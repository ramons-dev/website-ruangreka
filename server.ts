import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { eq } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import {
  approvalLogs,
  attendanceCorrections,
  attendanceRecords,
  documents,
  expenses,
  inventoryTransactions,
  materialItems,
  materialRequests,
  notifications,
  profiles,
  progressReports,
  projectIssues,
  projectMembers,
  projects,
  stockOpnameItems,
  stockOpnameSessions,
  tasks,
  userInvitations,
} from './src/db/schema.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  canAccessModule,
  canManageUsers,
  hasPermission,
} from './src/domain/rbac.ts';
import {
  checkInSchema,
  createExpenseSchema,
  createIssueSchema,
  createProjectSchema,
  createTaskSchema,
  inviteUserSchema,
  materialRequestSchema,
  onboardingSchema,
  progressReportSchema,
} from './src/domain/validators.ts';
import {
  computeOpnameVariance,
  computeStockBalances,
  validateAttendanceCheckIn,
} from './src/domain/workflows.ts';
import {
  approveStockOpnameInDb,
  getWorkspaceStateForUser,
  recalculateProjectProgressInDb,
  recordAudit,
  resolveOrOnboardUser,
  reviewProgressReportInDb,
  seedInitialDatabaseData,
  transitionMaterialRequestInDb,
} from './src/services/workspaceService.ts';
import type { UserProfile } from './src/domain/types.ts';

const app = express();
app.use(express.json({ limit: '5mb' }));

async function getCurrentProfileOr403(
  req: AuthRequest,
  res: express.Response,
): Promise<UserProfile | null> {
  const uid = req.user?.uid;
  const email = req.user?.email ?? '';
  if (!uid || !email) {
    res.status(401).json({ error: 'Identitas pengguna tidak valid.' });
    return null;
  }
  const { user, accessDeniedReason } = await resolveOrOnboardUser(
    uid,
    email,
    req.user?.name,
  );
  if (!user) {
    res.status(403).json({ error: accessDeniedReason ?? 'Akses ditolak.' });
    return null;
  }
  return user;
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'ruang-reka' });
});

app.get('/api/workspace', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getCurrentProfileOr403(req, res);
    if (!user) return;
    const state = await getWorkspaceStateForUser(user);
    res.json(state);
  } catch (error) {
    console.error('Failed to load workspace:', error);
    res.status(500).json({ error: 'Gagal memuat data workspace.' });
  }
});

app.post('/api/seed-workspace', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getCurrentProfileOr403(req, res);
    if (!user) return;
    if (!canManageUsers(user.role)) {
      res.status(403).json({ error: 'Hanya Owner atau Super Admin yang dapat memuat data awal.' });
      return;
    }
    await seedInitialDatabaseData(user.id);
    const state = await getWorkspaceStateForUser(user);
    res.json(state);
  } catch (error) {
    console.error('Seed error:', error);
    res.status(500).json({ error: 'Gagal memuat data awal workspace.' });
  }
});

app.post('/api/onboarding', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getCurrentProfileOr403(req, res);
    if (!user) return;
    const parsed = onboardingSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data tidak valid.' });
      return;
    }
    await db
      .update(profiles)
      .set({
        displayName: parsed.data.displayName,
        username: parsed.data.username,
        phone: parsed.data.phone,
        onboarded: true,
        updatedAt: new Date(),
      })
      .where(eq(profiles.id, user.id));

    await recordAudit(user.id, 'USER_ONBOARDED', 'profile', user.id, `${parsed.data.displayName} menyelesaikan onboarding`);
    const state = await getWorkspaceStateForUser({ ...user, ...parsed.data, onboarded: true });
    res.json(state);
  } catch (error) {
    console.error('Onboarding error:', error);
    res.status(500).json({ error: 'Gagal menyimpan profil onboarding.' });
  }
});

app.post('/api/invitations', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getCurrentProfileOr403(req, res);
    if (!user) return;
    if (!canManageUsers(user.role)) {
      res.status(403).json({ error: 'Hanya Owner atau Super Admin yang dapat mengundang anggota.' });
      return;
    }
    const parsed = inviteUserSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Input tidak valid.' });
      return;
    }
    const email = parsed.data.email.toLowerCase();
    const [inv] = await db
      .insert(userInvitations)
      .values({
        email,
        role: parsed.data.role,
        departmentId: parsed.data.departmentId,
        invitedBy: user.id,
        status: 'pending',
      })
      .onConflictDoUpdate({
        target: userInvitations.email,
        set: { role: parsed.data.role, departmentId: parsed.data.departmentId, status: 'pending' },
      })
      .returning();

    await recordAudit(user.id, 'INVITE_USER', 'user_invitation', inv.id, `${user.displayName} mengundang ${email} sebagai ${parsed.data.role}`);
    res.status(201).json({ invitation: inv });
  } catch (error) {
    console.error('Invitation error:', error);
    res.status(500).json({ error: 'Gagal mengirim undangan pengguna.' });
  }
});

app.patch('/api/users/:id/role', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getCurrentProfileOr403(req, res);
    if (!user) return;
    if (!canManageUsers(user.role)) {
      res.status(403).json({ error: 'Tidak memiliki izin mengubah role.' });
      return;
    }
    const targetId = Number(req.params.id);
    const allowedRoles = new Set([
      'owner',
      'super_admin',
      'manager',
      'project_manager',
      'supervisor',
      'logistics',
      'finance',
      'designer',
      'worker',
    ]);
    const allowedStatuses = new Set(['invited', 'active', 'suspended', 'deactivated']);
    const { role, status } = req.body as { role?: string; status?: string };
    if (role !== undefined && !allowedRoles.has(role)) {
      res.status(400).json({ error: 'Role tidak valid.' });
      return;
    }
    if (status !== undefined && !allowedStatuses.has(status)) {
      res.status(400).json({ error: 'Status akun tidak valid.' });
      return;
    }
    const targetRows = await db.select().from(profiles).where(eq(profiles.id, targetId)).limit(1);
    const target = targetRows[0];
    if (!target) {
      res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
      return;
    }

    await db
      .update(profiles)
      .set({
        role: role ?? target.role,
        status: status ?? target.status,
        updatedAt: new Date(),
      })
      .where(eq(profiles.id, targetId));

    await recordAudit(
      user.id,
      'ROLE_UPDATED',
      'profile',
      targetId,
      `${user.displayName} memperbarui role/status ${target.displayName}`,
      { role: target.role, status: target.status },
      { role: role ?? target.role, status: status ?? target.status },
    );
    res.json({ ok: true });
  } catch (error) {
    console.error('Role update error:', error);
    res.status(500).json({ error: 'Gagal memperbarui role pengguna.' });
  }
});

app.post('/api/projects', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getCurrentProfileOr403(req, res);
    if (!user) return;
    if (!hasPermission(user.role, 'projects', 'create')) {
      res.status(403).json({ error: 'Peran Anda tidak diizinkan membuat proyek.' });
      return;
    }
    const parsed = createProjectSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data proyek tidak valid.' });
      return;
    }
    const [proj] = await db
      .insert(projects)
      .values({
        ...parsed.data,
        status: 'active',
        progressPercent: 0,
        managerId: user.id,
      })
      .returning();

    await db.insert(projectMembers).values({
      projectId: proj.id,
      profileId: user.id,
      projectRole: user.role,
    });

    await recordAudit(user.id, 'PROJECT_CREATED', 'project', proj.id, `${user.displayName} membuat proyek ${proj.name}`);
    res.status(201).json({ project: proj });
  } catch (error) {
    console.error('Create project error:', error);
    res.status(500).json({ error: 'Gagal membuat proyek baru.' });
  }
});

app.post('/api/tasks', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getCurrentProfileOr403(req, res);
    if (!user) return;
    if (!hasPermission(user.role, 'tasks', 'create')) {
      res.status(403).json({ error: 'Peran Anda tidak diizinkan membuat tugas.' });
      return;
    }
    const parsed = createTaskSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data tugas tidak valid.' });
      return;
    }
    const [task] = await db
      .insert(tasks)
      .values({
        ...parsed.data,
        status: 'todo',
        progressPercent: 0,
        createdBy: user.id,
      })
      .returning();

    await recalculateProjectProgressInDb(parsed.data.projectId);
    await recordAudit(user.id, 'TASK_CREATED', 'task', task.id, `${user.displayName} menambahkan tugas ${task.title}`);
    res.status(201).json({ task });
  } catch (error) {
    console.error('Create task error:', error);
    res.status(500).json({ error: 'Gagal membuat tugas.' });
  }
});

app.patch('/api/tasks/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getCurrentProfileOr403(req, res);
    if (!user) return;
    if (!hasPermission(user.role, 'tasks', 'update')) {
      res.status(403).json({ error: 'Tidak memiliki izin memperbarui tugas.' });
      return;
    }
    const taskId = Number(req.params.id);
    const existing = await db.select().from(tasks).where(eq(tasks.id, taskId)).limit(1);
    const task = existing[0];
    if (!task) {
      res.status(404).json({ error: 'Tugas tidak ditemukan.' });
      return;
    }
    const nextStatus = (req.body.status as string) ?? task.status;
    const nextProgress =
      nextStatus === 'completed'
        ? 100
        : typeof req.body.progressPercent === 'number'
          ? req.body.progressPercent
          : task.progressPercent;

    await db
      .update(tasks)
      .set({ status: nextStatus, progressPercent: nextProgress, updatedAt: new Date() })
      .where(eq(tasks.id, taskId));

    const projectProgress = await recalculateProjectProgressInDb(task.projectId);
    res.json({ ok: true, projectProgress });
  } catch (error) {
    console.error('Update task error:', error);
    res.status(500).json({ error: 'Gagal memperbarui status tugas.' });
  }
});

app.post('/api/attendance/check-in', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getCurrentProfileOr403(req, res);
    if (!user) return;
    const parsed = checkInSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data absensi tidak valid.' });
      return;
    }
    const workDate = new Date().toISOString().slice(0, 10);
    const existingByIdemp = await db
      .select()
      .from(attendanceRecords)
      .where(eq(attendanceRecords.idempotencyKey, parsed.data.idempotencyKey))
      .limit(1);
    if (existingByIdemp[0]) {
      res.json({ record: existingByIdemp[0], deduplicated: true });
      return;
    }

    const userRecords = await db
      .select()
      .from(attendanceRecords)
      .where(eq(attendanceRecords.profileId, user.id));
    const check = validateAttendanceCheckIn(
      userRecords.map((r) => ({
        ...r,
        checkInAt: r.checkInAt.toISOString(),
        checkOutAt: r.checkOutAt ? r.checkOutAt.toISOString() : null,
        checkInLat: r.checkInLat ?? '',
        checkInLng: r.checkInLng ?? '',
        checkOutLat: r.checkOutLat ?? '',
        checkOutLng: r.checkOutLng ?? '',
        method: r.method as 'gps' | 'qr' | 'manual',
        status: r.status as 'present' | 'late' | 'half_day' | 'leave',
        notes: r.notes ?? '',
        idempotencyKey: r.idempotencyKey ?? undefined,
      })),
      user.id,
      workDate,
    );
    if (!check.valid) {
      res.status(409).json({ error: check.reason });
      return;
    }

    const now = new Date();
    const isLate = now.getHours() > 8 || (now.getHours() === 8 && now.getMinutes() > 15);
    const [rec] = await db
      .insert(attendanceRecords)
      .values({
        profileId: user.id,
        projectId: parsed.data.projectId,
        workDate,
        checkInAt: now,
        checkInLat: parsed.data.lat,
        checkInLng: parsed.data.lng,
        method: parsed.data.method,
        status: isLate ? 'late' : 'present',
        notes: parsed.data.notes,
        idempotencyKey: parsed.data.idempotencyKey,
      })
      .returning();

    res.status(201).json({ record: rec });
  } catch (error) {
    console.error('Check-in error:', error);
    res.status(500).json({ error: 'Gagal mencatat absensi masuk.' });
  }
});

app.post('/api/attendance/check-out', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getCurrentProfileOr403(req, res);
    if (!user) return;
    const { attendanceId, lat, lng } = req.body as {
      attendanceId: number;
      lat?: string;
      lng?: string;
    };
    const rows = await db
      .select()
      .from(attendanceRecords)
      .where(eq(attendanceRecords.id, attendanceId))
      .limit(1);
    const rec = rows[0];
    if (!rec || rec.profileId !== user.id) {
      res.status(404).json({ error: 'Sesi check-in tidak ditemukan.' });
      return;
    }
    if (rec.checkOutAt) {
      res.status(409).json({ error: 'Sesi ini sudah check-out sebelumnya.' });
      return;
    }
    const [updated] = await db
      .update(attendanceRecords)
      .set({
        checkOutAt: new Date(),
        checkOutLat: lat ?? '',
        checkOutLng: lng ?? '',
      })
      .where(eq(attendanceRecords.id, attendanceId))
      .returning();

    res.json({ record: updated });
  } catch (error) {
    console.error('Check-out error:', error);
    res.status(500).json({ error: 'Gagal mencatat absensi keluar.' });
  }
});

app.post('/api/attendance/corrections', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getCurrentProfileOr403(req, res);
    if (!user) return;
    const { attendanceId, requestedCheckIn, requestedCheckOut, reason } = req.body as {
      attendanceId: number;
      requestedCheckIn: string;
      requestedCheckOut?: string;
      reason: string;
    };
    if (!attendanceId || !requestedCheckIn || !reason?.trim()) {
      res.status(400).json({ error: 'Lengkapi data koreksi absensi dan alasan.' });
      return;
    }
    const [corr] = await db
      .insert(attendanceCorrections)
      .values({
        attendanceId,
        profileId: user.id,
        requestedCheckIn,
        requestedCheckOut: requestedCheckOut ?? '',
        reason: reason.trim(),
        status: 'pending',
      })
      .returning();
    res.status(201).json({ correction: corr });
  } catch (error) {
    console.error('Attendance correction error:', error);
    res.status(500).json({ error: 'Gagal mengajukan koreksi absensi.' });
  }
});

app.patch('/api/attendance/corrections/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getCurrentProfileOr403(req, res);
    if (!user) return;
    if (!hasPermission(user.role, 'attendance', 'approve')) {
      res.status(403).json({ error: 'Tidak memiliki izin menyetujui koreksi absensi.' });
      return;
    }
    const id = Number(req.params.id);
    const { status, reviewNote } = req.body as { status: 'approved' | 'rejected'; reviewNote?: string };
    await db
      .update(attendanceCorrections)
      .set({
        status,
        reviewedBy: user.id,
        reviewedAt: new Date(),
        reviewNote: reviewNote ?? '',
      })
      .where(eq(attendanceCorrections.id, id));
    await recordAudit(user.id, 'ATTENDANCE_CORRECTION_REVIEW', 'attendance_correction', id, `${user.displayName} ${status} koreksi absensi #${id}`);
    res.json({ ok: true });
  } catch (error) {
    console.error('Correction review error:', error);
    res.status(500).json({ error: 'Gagal memproses koreksi absensi.' });
  }
});

app.post('/api/inventory/transactions', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getCurrentProfileOr403(req, res);
    if (!user) return;
    if (!hasPermission(user.role, 'inventory', 'manage') && !hasPermission(user.role, 'inventory', 'create')) {
      res.status(403).json({ error: 'Tidak memiliki izin mencatat transaksi stok.' });
      return;
    }
    const { materialId, locationId, targetLocationId, projectId, txType, quantity, notes } = req.body as {
      materialId: number;
      locationId: number;
      targetLocationId?: number | null;
      projectId?: number | null;
      txType: 'IN' | 'OUT' | 'TRANSFER';
      quantity: number;
      notes?: string;
    };
    if (!materialId || !locationId || !quantity || quantity <= 0) {
      res.status(400).json({ error: 'Material, lokasi, dan jumlah (> 0) wajib diisi.' });
      return;
    }
    if (txType === 'OUT' || txType === 'TRANSFER') {
      const allTx = await db.select().from(inventoryTransactions);
      const balances = computeStockBalances(
        allTx.map((t) => ({
          ...t,
          txType: t.txType as 'IN' | 'OUT' | 'TRANSFER' | 'ADJUSTMENT',
          referenceType: t.referenceType ?? 'manual',
          notes: t.notes ?? '',
          status: t.status as 'pending' | 'approved' | 'rejected',
          createdAt: t.createdAt.toISOString(),
        })),
      );
      const available = balances.get(`${materialId}:${locationId}`) ?? 0;
      if (available < quantity) {
        res.status(400).json({ error: `Stok di lokasi sumber tidak cukup (tersedia ${available}).` });
        return;
      }
    }

    const [created] = await db
      .insert(inventoryTransactions)
      .values({
        materialId,
        locationId,
        targetLocationId: targetLocationId ?? null,
        projectId: projectId ?? null,
        txType,
        quantity,
        referenceType: 'manual_ledger',
        notes: notes ?? '',
        status: 'approved',
        createdBy: user.id,
        approvedBy: user.id,
      })
      .returning();

    await recordAudit(user.id, `INVENTORY_${txType}`, 'inventory_transaction', created.id, `${user.displayName} mencatat ${txType} (${quantity}) pada material #${materialId}`);
    res.status(201).json({ transaction: created });
  } catch (error) {
    console.error('Inventory tx error:', error);
    res.status(500).json({ error: 'Gagal mencatat transaksi stok.' });
  }
});

app.post('/api/material-requests', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getCurrentProfileOr403(req, res);
    if (!user) return;
    const parsed = materialRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Permintaan material tidak valid.' });
      return;
    }
    const existing = await db
      .select()
      .from(materialRequests)
      .where(eq(materialRequests.idempotencyKey, parsed.data.idempotencyKey))
      .limit(1);
    if (existing[0]) {
      res.json({ materialRequest: existing[0], deduplicated: true });
      return;
    }
    const matRows = await db
      .select()
      .from(materialItems)
      .where(eq(materialItems.id, parsed.data.materialId))
      .limit(1);
    if (!matRows[0]) {
      res.status(404).json({ error: 'Material tidak ditemukan.' });
      return;
    }
    const requestNumber = `MR-${Date.now().toString().slice(-6)}`;
    const [mr] = await db
      .insert(materialRequests)
      .values({
        requestNumber,
        projectId: parsed.data.projectId,
        requesterId: user.id,
        materialId: parsed.data.materialId,
        quantity: parsed.data.quantity,
        unit: matRows[0].unit,
        requiredDate: parsed.data.requiredDate,
        notes: parsed.data.notes,
        status: 'submitted',
        idempotencyKey: parsed.data.idempotencyKey,
      })
      .returning();

    await recordAudit(user.id, 'MR_SUBMITTED', 'material_request', mr.requestNumber, `${user.displayName} mengajukan permintaan ${mr.quantity} ${mr.unit} ${matRows[0].name}`);
    res.status(201).json({ materialRequest: mr });
  } catch (error) {
    console.error('Create MR error:', error);
    res.status(500).json({ error: 'Gagal membuat permintaan material.' });
  }
});

app.patch('/api/material-requests/:id/transition', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getCurrentProfileOr403(req, res);
    if (!user) return;
    const id = Number(req.params.id);
    const { nextStatus, note } = req.body as {
      nextStatus: 'pm_approved' | 'logistics_verified' | 'issued' | 'received' | 'rejected' | 'revision_required';
      note?: string;
    };
    await transitionMaterialRequestInDb(id, nextStatus, user, note ?? '');
    res.json({ ok: true });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Gagal memperbarui status permintaan material.';
    res.status(400).json({ error: msg });
  }
});

app.post('/api/stock-opname', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getCurrentProfileOr403(req, res);
    if (!user) return;
    if (!canAccessModule(user.role, 'inventory')) {
      res.status(403).json({ error: 'Tidak memiliki akses ke modul inventori.' });
      return;
    }
    const { locationId, notes, items } = req.body as {
      locationId: number;
      notes?: string;
      items: { materialId: number; physicalQty: number; notes?: string }[];
    };
    if (!locationId || !Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'Pilih lokasi gudang dan minimal satu item opname.' });
      return;
    }

    const allTx = await db.select().from(inventoryTransactions);
    const balances = computeStockBalances(
      allTx.map((t) => ({
        ...t,
        txType: t.txType as 'IN' | 'OUT' | 'TRANSFER' | 'ADJUSTMENT',
        referenceType: t.referenceType ?? 'manual',
        notes: t.notes ?? '',
        status: t.status as 'pending' | 'approved' | 'rejected',
        createdAt: t.createdAt.toISOString(),
      })),
    );

    const sessionCode = `OPN-${Date.now().toString().slice(-6)}`;
    const [session] = await db
      .insert(stockOpnameSessions)
      .values({
        sessionCode,
        locationId,
        conductedBy: user.id,
        status: 'submitted',
        notes: notes ?? '',
      })
      .returning();

    for (const item of items) {
      const systemQty = balances.get(`${item.materialId}:${locationId}`) ?? 0;
      const varianceQty = computeOpnameVariance(systemQty, item.physicalQty);
      await db.insert(stockOpnameItems).values({
        sessionId: session.id,
        materialId: item.materialId,
        systemQty,
        physicalQty: item.physicalQty,
        varianceQty,
        notes: item.notes ?? '',
      });
    }

    await recordAudit(user.id, 'OPNAME_SUBMITTED', 'stock_opname', sessionCode, `${user.displayName} mengirim sesi stock opname ${sessionCode}`);
    res.status(201).json({ session });
  } catch (error) {
    console.error('Stock opname error:', error);
    res.status(500).json({ error: 'Gagal menyimpan stock opname.' });
  }
});

app.post('/api/stock-opname/:id/approve', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getCurrentProfileOr403(req, res);
    if (!user) return;
    await approveStockOpnameInDb(Number(req.params.id), user);
    res.json({ ok: true });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Gagal menyetujui stock opname.';
    res.status(400).json({ error: msg });
  }
});

app.post('/api/progress-reports', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getCurrentProfileOr403(req, res);
    if (!user) return;
    if (!hasPermission(user.role, 'progress', 'create')) {
      res.status(403).json({ error: 'Peran Anda tidak diizinkan membuat laporan progres.' });
      return;
    }
    const parsed = progressReportSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Laporan progres tidak valid.' });
      return;
    }
    const existing = await db
      .select()
      .from(progressReports)
      .where(eq(progressReports.idempotencyKey, parsed.data.idempotencyKey))
      .limit(1);
    if (existing[0]) {
      res.json({ report: existing[0], deduplicated: true });
      return;
    }

    const [created] = await db
      .insert(progressReports)
      .values({
        ...parsed.data,
        authorId: user.id,
        status: 'submitted',
      })
      .returning();

    await recordAudit(user.id, 'PROGRESS_SUBMITTED', 'progress_report', created.id, `${user.displayName} mengirim laporan progres harian (${created.progressPercent}%)`);
    res.status(201).json({ report: created });
  } catch (error) {
    console.error('Progress report error:', error);
    res.status(500).json({ error: 'Gagal mengirim laporan progres.' });
  }
});

app.patch('/api/progress-reports/:id/review', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getCurrentProfileOr403(req, res);
    if (!user) return;
    const { status, reviewNote } = req.body as {
      status: 'approved' | 'revision_required';
      reviewNote?: string;
    };
    await reviewProgressReportInDb(Number(req.params.id), status, user, reviewNote ?? '');
    res.json({ ok: true });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Gagal meninjau laporan progres.';
    res.status(400).json({ error: msg });
  }
});

app.post('/api/expenses', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getCurrentProfileOr403(req, res);
    if (!user) return;
    if (!hasPermission(user.role, 'finance', 'create') && user.role !== 'supervisor') {
      res.status(403).json({ error: 'Tidak memiliki izin mengajukan pengeluaran.' });
      return;
    }
    const parsed = createExpenseSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data pengeluaran tidak valid.' });
      return;
    }
    const expenseNumber = `EXP-${Date.now().toString().slice(-6)}`;
    const [exp] = await db
      .insert(expenses)
      .values({
        ...parsed.data,
        expenseNumber,
        amountPaid: 0,
        status: 'proposed',
        requestedBy: user.id,
      })
      .returning();

    await recordAudit(user.id, 'EXPENSE_PROPOSED', 'expense', exp.expenseNumber, `${user.displayName} mengajukan ${exp.expenseNumber}`);
    res.status(201).json({ expense: exp });
  } catch (error) {
    console.error('Expense create error:', error);
    res.status(500).json({ error: 'Gagal mengajukan pengeluaran.' });
  }
});

app.patch('/api/expenses/:id/status', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getCurrentProfileOr403(req, res);
    if (!user) return;
    if (!hasPermission(user.role, 'finance', 'approve') && !hasPermission(user.role, 'approvals', 'approve')) {
      res.status(403).json({ error: 'Tidak memiliki izin memproses approval keuangan.' });
      return;
    }
    const id = Number(req.params.id);
    const { status, note } = req.body as { status: 'approved' | 'paid' | 'rejected'; note?: string };
    const existing = await db.select().from(expenses).where(eq(expenses.id, id)).limit(1);
    const exp = existing[0];
    if (!exp) {
      res.status(404).json({ error: 'Data pengeluaran tidak ditemukan.' });
      return;
    }
    await db
      .update(expenses)
      .set({
        status,
        approvedBy: user.id,
        approvedAt: status === 'approved' ? new Date() : exp.approvedAt,
        paidAt: status === 'paid' ? new Date() : exp.paidAt,
        amountPaid: status === 'paid' ? exp.amountPlanned : exp.amountPaid,
      })
      .where(eq(expenses.id, id));

    await db.insert(approvalLogs).values({
      entityType: 'expense',
      entityId: id,
      action: status,
      actorId: user.id,
      notes: note ?? '',
    });
    await recordAudit(user.id, `EXPENSE_${status.toUpperCase()}`, 'expense', exp.expenseNumber, `${user.displayName} mengubah status ${exp.expenseNumber} menjadi ${status}`);
    res.json({ ok: true });
  } catch (error) {
    console.error('Expense status error:', error);
    res.status(500).json({ error: 'Gagal memperbarui status pengeluaran.' });
  }
});

app.post('/api/issues', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getCurrentProfileOr403(req, res);
    if (!user) return;
    const parsed = createIssueSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data kendala tidak valid.' });
      return;
    }
    const [issue] = await db
      .insert(projectIssues)
      .values({
        ...parsed.data,
        reportedBy: user.id,
        status: 'open',
      })
      .returning();
    await recordAudit(user.id, 'ISSUE_REPORTED', 'project_issue', issue.id, `${user.displayName} melaporkan kendala: ${issue.title}`);
    res.status(201).json({ issue });
  } catch (error) {
    console.error('Issue create error:', error);
    res.status(500).json({ error: 'Gagal mencatat kendala proyek.' });
  }
});

app.patch('/api/issues/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getCurrentProfileOr403(req, res);
    if (!user) return;
    const id = Number(req.params.id);
    const { status, resolutionNote } = req.body as { status: 'open' | 'investigating' | 'resolved' | 'closed'; resolutionNote?: string };
    await db
      .update(projectIssues)
      .set({ status, resolutionNote: resolutionNote ?? '' })
      .where(eq(projectIssues.id, id));
    res.json({ ok: true });
  } catch (error) {
    console.error('Issue update error:', error);
    res.status(500).json({ error: 'Gagal memperbarui status kendala.' });
  }
});

app.post('/api/documents', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getCurrentProfileOr403(req, res);
    if (!user) return;
    const { projectId, title, docType, version, fileUrl, fileSizeKb, notes } = req.body as {
      projectId: number;
      title: string;
      docType: 'drawing' | 'floorplan' | 'contract' | 'rab' | 'invoice' | 'technical';
      version: string;
      fileUrl: string;
      fileSizeKb?: number;
      notes?: string;
    };
    if (!projectId || !title?.trim() || !fileUrl?.trim()) {
      res.status(400).json({ error: 'Judul, proyek, dan berkas dokumen wajib diisi.' });
      return;
    }
    const [doc] = await db
      .insert(documents)
      .values({
        projectId,
        title: title.trim(),
        docType,
        version: version || 'v1.0',
        fileUrl,
        fileSizeKb: fileSizeKb ?? 250,
        uploadedBy: user.id,
        notes: notes ?? '',
      })
      .returning();
    res.status(201).json({ document: doc });
  } catch (error) {
    console.error('Document upload error:', error);
    res.status(500).json({ error: 'Gagal menyimpan dokumen.' });
  }
});

app.patch('/api/notifications/read-all', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getCurrentProfileOr403(req, res);
    if (!user) return;
    await db.update(notifications).set({ isRead: true }).where(eq(notifications.recipientId, user.id));
    res.json({ ok: true });
  } catch (error) {
    console.error('Notification mark read error:', error);
    res.status(500).json({ error: 'Gagal memperbarui notifikasi.' });
  }
});

const PORT = Number(process.env['PORT'] ?? 3000);

const DISABLED_HMR_CLIENT_STUB = `
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    prune() {},
    dispose() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url) {
  return url;
}
export class ErrorOverlay extends HTMLElement {}
`.trimStart();

async function startServer() {
  const httpServer = http.createServer(app);

  if (process.env['NODE_ENV'] !== 'production') {
    const disableHmr = process.env['DISABLE_HMR'] === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: disableHmr ? false : { server: httpServer },
      },
      appType: 'spa',
    });

    if (disableHmr) {
      app.get('/@vite/client', (_req, res) => {
        res.setHeader('Cache-Control', 'no-store');
        res.type('application/javascript').send(DISABLED_HMR_CLIENT_STUB);
      });
    }

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Ruang Reka server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
