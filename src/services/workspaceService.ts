import { desc, eq, ilike } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  approvalLogs,
  attendanceCorrections,
  attendanceRecords,
  auditLogs,
  departments,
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
  stockLocations,
  stockOpnameItems,
  stockOpnameSessions,
  tasks,
  userInvitations,
} from '../db/schema.ts';
import {
  canAccessModule,
  canAccessProject,
  filterAccessibleProjects,
  isCompanyWideRole,
} from '../domain/rbac.ts';
import {
  canTransitionMaterialRequest,
  canTransitionProgressReport,
  computeOpnameVariance,
  computeStockBalances,
  computeWeightedProjectProgress,
} from '../domain/workflows.ts';
import type {
  MaterialRequestStatus,
  ProgressReportStatus,
  Project,
  ProjectTask,
  UserProfile,
  UserRole,
  WorkspaceState,
} from '../domain/types.ts';
import { createSampleWorkspaceState, LEAD_AVATAR_IMAGE } from './seedData.ts';

function sanitizeDbError(message: string, error: unknown): Error {
  console.error(message, error);
  return new Error('Terjadi kesalahan pada database. Silakan coba beberapa saat lagi.', {
    cause: error,
  });
}

export async function resolveOrOnboardUser(
  uid: string,
  email: string,
  googleName?: string,
): Promise<{ user: UserProfile | null; accessDeniedReason?: string }> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail) {
    return { user: null, accessDeniedReason: 'Email akun Google tidak tersedia.' };
  }

  try {
    // Check existing profile by UID first, then by email
    const existingByUid = await db
      .select()
      .from(profiles)
      .where(eq(profiles.uid, uid))
      .limit(1);

    let profileRow = existingByUid[0];

    if (!profileRow) {
      const existingByEmail = await db
        .select()
        .from(profiles)
        .where(ilike(profiles.email, normalizedEmail))
        .limit(1);
      profileRow = existingByEmail[0];
    }

    if (!profileRow) {
      // Check if an explicit invitation exists
      const inviteRows = await db
        .select()
        .from(userInvitations)
        .where(ilike(userInvitations.email, normalizedEmail))
        .limit(1);
      const invite = inviteRows[0];

      if (invite && invite.status === 'pending') {
        const inserted = await db
          .insert(profiles)
          .values({
            uid,
            email: normalizedEmail,
            displayName: googleName || normalizedEmail.split('@')[0],
            username: normalizedEmail.split('@')[0].replace(/[^a-zA-Z0-9_.-]/g, ''),
            departmentId: invite.departmentId,
            role: invite.role,
            status: 'active',
            onboarded: false,
          })
          .returning();
        profileRow = inserted[0];

        await db
          .update(userInvitations)
          .set({ status: 'accepted', acceptedAt: new Date() })
          .where(eq(userInvitations.id, invite.id));
      } else {
        // Bootstrap ONLY if the workspace has zero profiles yet (first workspace owner setup)
        const allProfilesCount = await db.select({ id: profiles.id }).from(profiles).limit(1);
        if (allProfilesCount.length === 0) {
          const defaultDept = await ensureDefaultDepartments();
          const inserted = await db
            .insert(profiles)
            .values({
              uid,
              email: normalizedEmail,
              displayName: googleName || 'Owner Ruang Reka',
              username: normalizedEmail.split('@')[0].replace(/[^a-zA-Z0-9_.-]/g, ''),
              avatarUrl: LEAD_AVATAR_IMAGE,
              departmentId: defaultDept?.id ?? null,
              role: 'owner',
              status: 'active',
              onboarded: false,
            })
            .returning();
          profileRow = inserted[0];
        } else {
          return {
            user: null,
            accessDeniedReason:
              'Akun Anda belum terdaftar pada daftar undangan internal Ruang Reka. Hubungi Super Admin untuk aktivasi akun.',
          };
        }
      }
    } else {
      // Bind UID if invited profile logged in for first time
      if (!profileRow.uid || profileRow.status === 'invited') {
        const updated = await db
          .update(profiles)
          .set({
            uid,
            status: profileRow.status === 'invited' ? 'active' : profileRow.status,
            updatedAt: new Date(),
          })
          .where(eq(profiles.id, profileRow.id))
          .returning();
        profileRow = updated[0];
      }
    }

    if (profileRow.status === 'suspended' || profileRow.status === 'deactivated') {
      return {
        user: null,
        accessDeniedReason: 'Status akun Anda sedang dinonaktifkan. Hubungi Super Admin.',
      };
    }

    return {
      user: {
        id: profileRow.id,
        uid: profileRow.uid,
        email: profileRow.email,
        displayName: profileRow.displayName,
        username: profileRow.username ?? '',
        phone: profileRow.phone ?? '',
        avatarUrl: profileRow.avatarUrl ?? '',
        departmentId: profileRow.departmentId ?? null,
        role: profileRow.role as UserRole,
        status: profileRow.status as UserProfile['status'],
        onboarded: profileRow.onboarded,
      },
    };
  } catch (error) {
    throw sanitizeDbError('Failed to resolve user profile:', error);
  }
}

async function ensureDefaultDepartments() {
  const existing = await db.select().from(departments).limit(1);
  if (existing[0]) return existing[0];
  const sample = createSampleWorkspaceState();
  const inserted = await db
    .insert(departments)
    .values(
      sample.departments.map((d) => ({
        code: d.code,
        name: d.name,
        description: d.description,
      })),
    )
    .returning();
  return inserted[0];
}

export async function getWorkspaceStateForUser(user: UserProfile): Promise<WorkspaceState> {
  try {
    const [
      deptRows,
      profileRows,
      inviteRows,
      projectRows,
      memberRows,
      taskRows,
      attendanceRows,
      correctionRows,
      locationRows,
      materialRows,
      txRows,
      mrRows,
      opnameSessionRows,
      opnameItemRows,
      reportRows,
      issueRows,
      docRows,
      expenseRows,
      notifRows,
      auditRows,
    ] = await Promise.all([
      db.select().from(departments),
      db.select().from(profiles),
      canAccessModule(user.role, 'team') ? db.select().from(userInvitations) : Promise.resolve([]),
      db.select().from(projects).orderBy(desc(projects.id)),
      db.select().from(projectMembers),
      db.select().from(tasks).orderBy(desc(tasks.id)),
      db.select().from(attendanceRecords).orderBy(desc(attendanceRecords.id)).limit(100),
      db.select().from(attendanceCorrections).orderBy(desc(attendanceCorrections.id)),
      db.select().from(stockLocations),
      db.select().from(materialItems),
      db.select().from(inventoryTransactions).orderBy(desc(inventoryTransactions.id)).limit(200),
      db.select().from(materialRequests).orderBy(desc(materialRequests.id)),
      db.select().from(stockOpnameSessions).orderBy(desc(stockOpnameSessions.id)),
      db.select().from(stockOpnameItems),
      db.select().from(progressReports).orderBy(desc(progressReports.id)),
      db.select().from(projectIssues).orderBy(desc(projectIssues.id)),
      db.select().from(documents).orderBy(desc(documents.id)),
      canAccessModule(user.role, 'finance') ? db.select().from(expenses).orderBy(desc(expenses.id)) : Promise.resolve([]),
      db.select().from(notifications).where(eq(notifications.recipientId, user.id)).orderBy(desc(notifications.id)).limit(30),
      canAccessModule(user.role, 'audit') ? db.select().from(auditLogs).orderBy(desc(auditLogs.id)).limit(50) : Promise.resolve([]),
    ]);

    const deptMap = new Map(deptRows.map((d) => [d.id, d.name]));
    const profileMap = new Map(profileRows.map((p) => [p.id, p.displayName]));

    const allProjects: Project[] = projectRows.map((p) => ({
      id: p.id,
      code: p.code,
      name: p.name,
      clientName: p.clientName,
      location: p.location,
      category: p.category as Project['category'],
      status: p.status as Project['status'],
      startDate: p.startDate,
      endDate: p.endDate,
      budgetPlanned: Number(p.budgetPlanned),
      progressPercent: p.progressPercent,
      managerId: p.managerId,
      memberIds: memberRows.filter((m) => m.projectId === p.id).map((m) => m.profileId),
    }));

    const accessibleProjects = filterAccessibleProjects(user, allProjects);
    const accessibleProjectIds = new Set(accessibleProjects.map((p) => p.id));

    return {
      currentUser: {
        ...user,
        departmentName: user.departmentId ? deptMap.get(user.departmentId) : undefined,
      },
      departments: deptRows.map((d) => ({
        id: d.id,
        code: d.code,
        name: d.name,
        description: d.description ?? '',
      })),
      profiles: profileRows.map((p) => ({
        id: p.id,
        uid: p.uid,
        email: p.email,
        displayName: p.displayName,
        username: p.username ?? '',
        phone: p.phone ?? '',
        avatarUrl: p.avatarUrl ?? '',
        departmentId: p.departmentId,
        departmentName: p.departmentId ? deptMap.get(p.departmentId) : undefined,
        role: p.role as UserRole,
        status: p.status as UserProfile['status'],
        onboarded: p.onboarded,
      })),
      invitations: inviteRows.map((inv) => ({
        id: inv.id,
        email: inv.email,
        role: inv.role as UserRole,
        departmentId: inv.departmentId,
        status: inv.status as 'pending' | 'accepted' | 'revoked',
        createdAt: inv.createdAt.toISOString(),
      })),
      projects: accessibleProjects,
      tasks: taskRows
        .filter((t) => accessibleProjectIds.has(t.projectId))
        .map((t) => ({
          id: t.id,
          projectId: t.projectId,
          milestoneId: t.milestoneId,
          title: t.title,
          description: t.description ?? '',
          status: t.status as ProjectTask['status'],
          priority: t.priority as ProjectTask['priority'],
          assigneeId: t.assigneeId,
          dueDate: t.dueDate,
          progressPercent: t.progressPercent,
          weight: t.weight,
        })),
      attendanceRecords: attendanceRows
        .filter((a) => isCompanyWideRole(user.role) || a.profileId === user.id || accessibleProjectIds.has(a.projectId))
        .map((a) => ({
          id: a.id,
          profileId: a.profileId,
          projectId: a.projectId,
          workDate: a.workDate,
          checkInAt: a.checkInAt.toISOString(),
          checkOutAt: a.checkOutAt ? a.checkOutAt.toISOString() : null,
          checkInLat: a.checkInLat ?? '',
          checkInLng: a.checkInLng ?? '',
          checkOutLat: a.checkOutLat ?? '',
          checkOutLng: a.checkOutLng ?? '',
          method: a.method as 'gps' | 'qr' | 'manual',
          status: a.status as 'present' | 'late' | 'half_day' | 'leave',
          notes: a.notes ?? '',
          idempotencyKey: a.idempotencyKey ?? undefined,
          syncStatus: 'synced',
        })),
      attendanceCorrections: correctionRows
        .filter((c) => isCompanyWideRole(user.role) || user.role === 'project_manager' || c.profileId === user.id)
        .map((c) => ({
          id: c.id,
          attendanceId: c.attendanceId,
          profileId: c.profileId,
          requestedCheckIn: c.requestedCheckIn,
          requestedCheckOut: c.requestedCheckOut ?? '',
          reason: c.reason,
          status: c.status as 'pending' | 'approved' | 'rejected',
          reviewedBy: c.reviewedBy,
          reviewNote: c.reviewNote ?? '',
          createdAt: c.createdAt.toISOString(),
        })),
      stockLocations: locationRows.map((l) => ({
        id: l.id,
        name: l.name,
        type: l.type as 'central_warehouse' | 'project_site',
        projectId: l.projectId,
        address: l.address ?? '',
      })),
      materialItems: materialRows.map((m) => ({
        id: m.id,
        sku: m.sku,
        name: m.name,
        category: m.category,
        unit: m.unit,
        minStock: m.minStock,
        unitCost: m.unitCost,
      })),
      inventoryTransactions: txRows.map((tx) => ({
        id: tx.id,
        materialId: tx.materialId,
        locationId: tx.locationId,
        targetLocationId: tx.targetLocationId,
        projectId: tx.projectId,
        txType: tx.txType as 'IN' | 'OUT' | 'TRANSFER' | 'ADJUSTMENT',
        quantity: tx.quantity,
        referenceType: tx.referenceType ?? 'manual',
        referenceId: tx.referenceId,
        notes: tx.notes ?? '',
        status: tx.status as 'pending' | 'approved' | 'rejected',
        createdBy: tx.createdBy,
        approvedBy: tx.approvedBy,
        createdAt: tx.createdAt.toISOString(),
      })),
      materialRequests: mrRows
        .filter((mr) => isCompanyWideRole(user.role) || accessibleProjectIds.has(mr.projectId))
        .map((mr) => ({
          id: mr.id,
          requestNumber: mr.requestNumber,
          projectId: mr.projectId,
          requesterId: mr.requesterId,
          materialId: mr.materialId,
          quantity: mr.quantity,
          unit: mr.unit,
          requiredDate: mr.requiredDate,
          notes: mr.notes ?? '',
          status: mr.status as MaterialRequestStatus,
          pmApprovedBy: mr.pmApprovedBy,
          logisticsBy: mr.logisticsBy,
          createdAt: mr.createdAt.toISOString(),
          idempotencyKey: mr.idempotencyKey ?? undefined,
        })),
      stockOpnameSessions: opnameSessionRows.map((s) => ({
        id: s.id,
        sessionCode: s.sessionCode,
        locationId: s.locationId,
        conductedBy: s.conductedBy,
        status: s.status as 'draft' | 'submitted' | 'approved' | 'rejected',
        notes: s.notes ?? '',
        reviewedBy: s.reviewedBy,
        createdAt: s.createdAt.toISOString(),
        items: opnameItemRows
          .filter((item) => item.sessionId === s.id)
          .map((item) => ({
            id: item.id,
            materialId: item.materialId,
            systemQty: item.systemQty,
            physicalQty: item.physicalQty,
            varianceQty: item.varianceQty,
            notes: item.notes ?? '',
          })),
      })),
      progressReports: reportRows
        .filter((r) => accessibleProjectIds.has(r.projectId))
        .map((r) => ({
          id: r.id,
          projectId: r.projectId,
          taskId: r.taskId,
          authorId: r.authorId,
          reportDate: r.reportDate,
          progressPercent: r.progressPercent,
          workerCount: r.workerCount,
          weatherCondition: r.weatherCondition ?? 'Cerah',
          workSummary: r.workSummary,
          materialUsageNote: r.materialUsageNote ?? '',
          obstacles: r.obstacles ?? '',
          photoUrls: Array.isArray(r.photoUrls) ? r.photoUrls : [],
          status: r.status as ProgressReportStatus,
          reviewedBy: r.reviewedBy,
          reviewNote: r.reviewNote ?? '',
          createdAt: r.createdAt.toISOString(),
          idempotencyKey: r.idempotencyKey ?? undefined,
        })),
      issues: issueRows
        .filter((i) => accessibleProjectIds.has(i.projectId))
        .map((i) => ({
          id: i.id,
          projectId: i.projectId,
          reportedBy: i.reportedBy,
          assigneeId: i.assigneeId,
          title: i.title,
          category: i.category as 'technical' | 'material' | 'safety' | 'schedule' | 'weather',
          priority: i.priority as 'low' | 'medium' | 'high' | 'critical',
          status: i.status as 'open' | 'investigating' | 'resolved' | 'closed',
          description: i.description,
          resolutionNote: i.resolutionNote ?? '',
          createdAt: i.createdAt.toISOString(),
        })),
      documents: docRows
        .filter((d) => accessibleProjectIds.has(d.projectId))
        .map((d) => ({
          id: d.id,
          projectId: d.projectId,
          title: d.title,
          docType: d.docType as 'drawing' | 'floorplan' | 'contract' | 'rab' | 'invoice' | 'technical',
          version: d.version,
          fileUrl: d.fileUrl,
          fileSizeKb: d.fileSizeKb,
          uploadedBy: d.uploadedBy,
          notes: d.notes ?? '',
          createdAt: d.createdAt.toISOString(),
        })),
      expenses: expenseRows
        .filter((e) => isCompanyWideRole(user.role) || accessibleProjectIds.has(e.projectId))
        .map((e) => ({
          id: e.id,
          expenseNumber: e.expenseNumber,
          projectId: e.projectId,
          category: e.category as 'material' | 'labor' | 'equipment' | 'kasbon' | 'vendor' | 'operational',
          description: e.description,
          vendorName: e.vendorName ?? '',
          amountPlanned: Number(e.amountPlanned),
          amountPaid: Number(e.amountPaid),
          status: e.status as 'proposed' | 'approved' | 'paid' | 'rejected',
          requestedBy: e.requestedBy,
          approvedBy: e.approvedBy,
          createdAt: e.createdAt.toISOString(),
        })),
      notifications: notifRows.map((n) => ({
        id: n.id,
        recipientId: n.recipientId,
        type: n.type,
        title: n.title,
        message: n.message,
        entityType: n.entityType ?? '',
        entityId: n.entityId,
        actionPath: n.actionPath ?? 'dashboard',
        isRead: n.isRead,
        createdAt: n.createdAt.toISOString(),
      })),
      auditLogs: auditRows.map((log) => ({
        id: log.id,
        actorId: log.actorId,
        actorName: log.actorId ? profileMap.get(log.actorId) ?? 'Sistem' : 'Sistem',
        action: log.action,
        entityType: log.entityType,
        entityId: log.entityId,
        summary: log.summary,
        createdAt: log.createdAt.toISOString(),
      })),
    };
  } catch (error) {
    throw sanitizeDbError('Failed to fetch workspace state:', error);
  }
}

export async function seedInitialDatabaseData(ownerProfileId: number): Promise<void> {
  try {
    const existingProjects = await db.select({ id: projects.id }).from(projects).limit(1);
    if (existingProjects.length > 0) return;

    const sample = createSampleWorkspaceState();
    await ensureDefaultDepartments();
    const deptList = await db.select().from(departments);
    const deptByCode = new Map(deptList.map((d) => [d.code, d.id]));

    const teamSeeds = sample.profiles.slice(1);
    const createdProfiles: number[] = [ownerProfileId];
    for (const member of teamSeeds) {
      const existing = await db
        .select()
        .from(profiles)
        .where(eq(profiles.email, member.email))
        .limit(1);
      if (existing[0]) {
        createdProfiles.push(existing[0].id);
      } else {
        const deptCode = sample.departments.find((d) => d.id === member.departmentId)?.code ?? 'FIELD';
        const ins = await db
          .insert(profiles)
          .values({
            email: member.email,
            displayName: member.displayName,
            username: member.username,
            phone: member.phone,
            role: member.role,
            departmentId: deptByCode.get(deptCode) ?? null,
            status: 'active',
            onboarded: true,
          })
          .returning();
        createdProfiles.push(ins[0].id);
      }
    }

    const insertedProjects = await db
      .insert(projects)
      .values(
        sample.projects.map((p) => ({
          code: p.code,
          name: p.name,
          clientName: p.clientName,
          location: p.location,
          category: p.category,
          status: p.status,
          startDate: p.startDate,
          endDate: p.endDate,
          budgetPlanned: p.budgetPlanned,
          progressPercent: p.progressPercent,
          managerId: createdProfiles[1] ?? ownerProfileId,
        })),
      )
      .returning();

    for (const proj of insertedProjects) {
      for (const profId of createdProfiles) {
        await db.insert(projectMembers).values({
          projectId: proj.id,
          profileId: profId,
          projectRole: profId === ownerProfileId ? 'owner' : 'member',
        });
      }
    }

    const firstProjId = insertedProjects[0]?.id;
    const secondProjId = insertedProjects[1]?.id ?? firstProjId;
    if (firstProjId) {
      await db.insert(tasks).values(
        sample.tasks.map((t) => ({
          projectId: t.projectId === 2 ? secondProjId : firstProjId,
          title: t.title,
          description: t.description,
          status: t.status,
          priority: t.priority,
          assigneeId: createdProfiles[2] ?? ownerProfileId,
          dueDate: t.dueDate,
          progressPercent: t.progressPercent,
          weight: t.weight,
          createdBy: ownerProfileId,
        })),
      );
    }

    const locs = await db
      .insert(stockLocations)
      .values(
        sample.stockLocations.map((l) => ({
          name: l.name,
          type: l.type,
          projectId: l.projectId === 1 ? firstProjId : l.projectId === 2 ? secondProjId : null,
          address: l.address,
        })),
      )
      .returning();

    const mats = await db
      .insert(materialItems)
      .values(
        sample.materialItems.map((m) => ({
          sku: m.sku,
          name: m.name,
          category: m.category,
          unit: m.unit,
          minStock: m.minStock,
          unitCost: m.unitCost,
        })),
      )
      .returning();

    if (locs[0] && mats.length > 0) {
      await db.insert(inventoryTransactions).values(
        mats.map((m, idx) => ({
          materialId: m.id,
          locationId: locs[0].id,
          txType: 'IN',
          quantity: idx === 3 ? 6 : 80 + idx * 15,
          referenceType: 'initial_seed',
          notes: 'Saldo awal Gudang Pusat',
          status: 'approved',
          createdBy: ownerProfileId,
          approvedBy: ownerProfileId,
        })),
      );
    }

    if (firstProjId && mats[0]) {
      await db.insert(materialRequests).values({
        requestNumber: `MR-${Date.now().toString().slice(-6)}`,
        projectId: firstProjId,
        requesterId: createdProfiles[2] ?? ownerProfileId,
        materialId: mats[0].id,
        quantity: 35,
        unit: mats[0].unit,
        requiredDate: '2026-12-14',
        notes: 'Untuk pekerjaan plesteran dinding lantai 2.',
        status: 'submitted',
      });

      await db.insert(progressReports).values({
        projectId: firstProjId,
        authorId: createdProfiles[2] ?? ownerProfileId,
        reportDate: '2026-12-11',
        progressPercent: 64,
        workerCount: 14,
        weatherCondition: 'Cerah Berawan',
        workSummary: 'Pemasangan rangka baja ringan dan kisi-kisi kayu jati lantai 2 berjalan sesuai jadwal.',
        materialUsageNote: 'Semen 15 sak, Kayu Jati 10 batang.',
        obstacles: '',
        photoUrls: sample.progressReports[0].photoUrls,
        status: 'submitted',
      });

      await db.insert(expenses).values(
        sample.expenses.map((e) => ({
          expenseNumber: `${e.expenseNumber}-${Math.floor(Math.random() * 90 + 10)}`,
          projectId: e.projectId === 2 ? secondProjId : firstProjId,
          category: e.category,
          description: e.description,
          vendorName: e.vendorName,
          amountPlanned: e.amountPlanned,
          amountPaid: e.amountPaid,
          status: e.status,
          requestedBy: ownerProfileId,
          approvedBy: e.status !== 'proposed' ? ownerProfileId : null,
        })),
      );
    }

    await db.insert(auditLogs).values({
      actorId: ownerProfileId,
      action: 'WORKSPACE_SEEDED',
      entityType: 'workspace',
      entityId: String(ownerProfileId),
      summary: 'Data operasional awal Ruang Reka dimuat ke database PostgreSQL',
    });
  } catch (error) {
    throw sanitizeDbError('Failed to seed workspace database:', error);
  }
}

export async function recordAudit(
  actorId: number | null,
  action: string,
  entityType: string,
  entityId: string | number,
  summary: string,
  beforeData?: unknown,
  afterData?: unknown,
) {
  await db.insert(auditLogs).values({
    actorId,
    action,
    entityType,
    entityId: String(entityId),
    summary,
    beforeData: beforeData ?? null,
    afterData: afterData ?? null,
  });
}

export async function recalculateProjectProgressInDb(projectId: number) {
  const projTasks = await db.select().from(tasks).where(eq(tasks.projectId, projectId));
  const mapped: ProjectTask[] = projTasks.map((t) => ({
    id: t.id,
    projectId: t.projectId,
    milestoneId: t.milestoneId,
    title: t.title,
    description: t.description ?? '',
    status: t.status as ProjectTask['status'],
    priority: t.priority as ProjectTask['priority'],
    assigneeId: t.assigneeId,
    dueDate: t.dueDate,
    progressPercent: t.progressPercent,
    weight: t.weight,
  }));
  const pct = computeWeightedProjectProgress(mapped);
  await db
    .update(projects)
    .set({ progressPercent: pct, updatedAt: new Date() })
    .where(eq(projects.id, projectId));
  return pct;
}

export async function transitionMaterialRequestInDb(
  requestId: number,
  nextStatus: MaterialRequestStatus,
  actor: UserProfile,
  note: string,
) {
  return db.transaction(async (tx) => {
    const existingRows = await tx
      .select()
      .from(materialRequests)
      .where(eq(materialRequests.id, requestId))
      .limit(1);
    const mr = existingRows[0];
    if (!mr) throw new Error('Permintaan material tidak ditemukan.');

    if (!canTransitionMaterialRequest(mr.status as MaterialRequestStatus, nextStatus, actor.role)) {
      throw new Error('Anda tidak memiliki izin untuk memproses status permintaan ini.');
    }

    const updateValues: Partial<typeof materialRequests.$inferInsert> = {
      status: nextStatus,
    };
    if (nextStatus === 'pm_approved') {
      updateValues.pmApprovedBy = actor.id;
      updateValues.pmApprovedAt = new Date();
    } else if (nextStatus === 'issued') {
      updateValues.logisticsBy = actor.id;
      updateValues.issuedAt = new Date();

      const centralLocs = await tx
        .select()
        .from(stockLocations)
        .where(eq(stockLocations.type, 'central_warehouse'))
        .limit(1);
      const siteLocs = await tx
        .select()
        .from(stockLocations)
        .where(eq(stockLocations.projectId, mr.projectId))
        .limit(1);

      if (centralLocs[0]) {
        const allTx = await tx.select().from(inventoryTransactions);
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
        const available = balances.get(`${mr.materialId}:${centralLocs[0].id}`) ?? 0;
        if (available < mr.quantity) {
          throw new Error(`Stok Gudang Pusat tidak mencukupi (tersedia ${available}, diminta ${mr.quantity}).`);
        }

        await tx.insert(inventoryTransactions).values({
          materialId: mr.materialId,
          locationId: centralLocs[0].id,
          targetLocationId: siteLocs[0]?.id ?? null,
          projectId: mr.projectId,
          txType: siteLocs[0] ? 'TRANSFER' : 'OUT',
          quantity: mr.quantity,
          referenceType: 'material_request',
          referenceId: mr.id,
          notes: `Pengeluaran material untuk ${mr.requestNumber}`,
          status: 'approved',
          createdBy: actor.id,
          approvedBy: actor.id,
        });
      }
    } else if (nextStatus === 'received') {
      updateValues.receivedAt = new Date();
    }

    await tx.update(materialRequests).set(updateValues).where(eq(materialRequests.id, requestId));
    await tx.insert(approvalLogs).values({
      entityType: 'material_request',
      entityId: requestId,
      action: nextStatus,
      actorId: actor.id,
      notes: note,
    });
    await tx.insert(auditLogs).values({
      actorId: actor.id,
      action: `MR_${nextStatus.toUpperCase()}`,
      entityType: 'material_request',
      entityId: mr.requestNumber,
      summary: `${actor.displayName} mengubah status ${mr.requestNumber} menjadi ${nextStatus}`,
    });
  });
}

export async function reviewProgressReportInDb(
  reportId: number,
  nextStatus: ProgressReportStatus,
  actor: UserProfile,
  reviewNote: string,
) {
  return db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(progressReports)
      .where(eq(progressReports.id, reportId))
      .limit(1);
    const report = rows[0];
    if (!report) throw new Error('Laporan progres tidak ditemukan.');

    if (!canTransitionProgressReport(report.status as ProgressReportStatus, nextStatus, actor.role)) {
      throw new Error('Peran Anda tidak diizinkan meninjau laporan progres ini.');
    }

    await tx
      .update(progressReports)
      .set({
        status: nextStatus,
        reviewedBy: actor.id,
        reviewedAt: new Date(),
        reviewNote,
      })
      .where(eq(progressReports.id, reportId));

    await tx.insert(approvalLogs).values({
      entityType: 'progress_report',
      entityId: reportId,
      action: nextStatus,
      actorId: actor.id,
      notes: reviewNote,
    });

    await tx.insert(notifications).values({
      recipientId: report.authorId,
      type: nextStatus === 'approved' ? 'progress_approved' : 'progress_revision',
      title:
        nextStatus === 'approved'
          ? 'Laporan Progres Disetujui'
          : 'Laporan Progres Memerlukan Revisi',
      message: reviewNote || `Status laporan tanggal ${report.reportDate}: ${nextStatus}`,
      entityType: 'progress_report',
      entityId: reportId,
      actionPath: 'progress',
    });

    await tx.insert(auditLogs).values({
      actorId: actor.id,
      action: `PROGRESS_${nextStatus.toUpperCase()}`,
      entityType: 'progress_report',
      entityId: String(reportId),
      summary: `${actor.displayName} memberi keputusan ${nextStatus} pada laporan progres #${reportId}`,
    });
  });
}

export async function approveStockOpnameInDb(sessionId: number, actor: UserProfile) {
  if (!['owner', 'super_admin', 'manager', 'project_manager', 'logistics'].includes(actor.role)) {
    throw new Error('Tidak memiliki izin menyetujui stock opname.');
  }
  return db.transaction(async (tx) => {
    const sessionRows = await tx
      .select()
      .from(stockOpnameSessions)
      .where(eq(stockOpnameSessions.id, sessionId))
      .limit(1);
    const session = sessionRows[0];
    if (!session) throw new Error('Sesi stock opname tidak ditemukan.');
    if (session.status === 'approved') throw new Error('Sesi ini sudah disetujui.');

    const items = await tx
      .select()
      .from(stockOpnameItems)
      .where(eq(stockOpnameItems.sessionId, sessionId));

    for (const item of items) {
      const variance = computeOpnameVariance(item.systemQty, item.physicalQty);
      if (variance !== 0) {
        await tx.insert(inventoryTransactions).values({
          materialId: item.materialId,
          locationId: session.locationId,
          txType: 'ADJUSTMENT',
          quantity: variance,
          referenceType: 'stock_opname',
          referenceId: session.id,
          notes: `Penyesuaian Stock Opname ${session.sessionCode}: ${item.notes || 'Selisih fisik'}`,
          status: 'approved',
          createdBy: session.conductedBy,
          approvedBy: actor.id,
        });
      }
    }

    await tx
      .update(stockOpnameSessions)
      .set({
        status: 'approved',
        reviewedBy: actor.id,
        reviewedAt: new Date(),
      })
      .where(eq(stockOpnameSessions.id, sessionId));

    await tx.insert(auditLogs).values({
      actorId: actor.id,
      action: 'OPNAME_APPROVED',
      entityType: 'stock_opname',
      entityId: session.sessionCode,
      summary: `${actor.displayName} menyetujui Stock Opname ${session.sessionCode} dan mencatat adjustment ke ledger`,
    });
  });
}

export { canAccessProject };
