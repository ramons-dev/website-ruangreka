import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { auth, authFetch, logOut, signInWithGoogle } from '../lib/firebase';
import {
  enqueueOfflineItem,
  loadOfflineQueue,
  markOfflineItemFailed,
  removeOfflineItem,
  type OfflineQueueItem,
} from '../lib/offlineQueue';
import { createSampleWorkspaceState } from '../services/seedData';
import {
  computeOpnameVariance,
  computeWeightedProjectProgress,
} from '../domain/workflows';
import type {
  AppModule,
  ExpenseStatus,
  MaterialRequestStatus,
  ProgressReportStatus,
  TaskPriority,
  TaskStatus,
  UserRole,
  WorkspaceState,
} from '../domain/types';

type AuthMode = 'loading' | 'unauthenticated' | 'access_denied' | 'onboarding' | 'authenticated' | 'preview';

interface WorkspaceContextValue {
  mode: AuthMode;
  firebaseUser: FirebaseUser | null;
  state: WorkspaceState | null;
  activeModule: AppModule;
  setActiveModule: (module: AppModule) => void;
  selectedProjectId: number | null;
  setSelectedProjectId: (id: number | null) => void;
  error: string | null;
  clearError: () => void;
  toast: string | null;
  clearToast: () => void;
  accessDeniedMessage: string | null;
  isOnline: boolean;
  offlineQueue: OfflineQueueItem[];
  loginWithGoogle: () => Promise<void>;
  enterPreviewMode: (role?: UserRole) => void;
  switchPreviewRole: (role: UserRole) => void;
  logout: () => Promise<void>;
  seedDatabase: () => Promise<void>;
  completeOnboarding: (payload: { displayName: string; username: string; phone: string }) => Promise<void>;
  inviteUser: (payload: { email: string; role: UserRole; departmentId: number | null }) => Promise<void>;
  updateUserRole: (profileId: number, role: UserRole, status?: 'active' | 'suspended') => Promise<void>;
  createProject: (payload: {
    code: string;
    name: string;
    clientName: string;
    location: string;
    category: 'construction' | 'renovation' | 'architecture' | 'interior';
    startDate: string;
    endDate: string;
    budgetPlanned: number;
  }) => Promise<void>;
  createTask: (payload: {
    projectId: number;
    title: string;
    description: string;
    priority: TaskPriority;
    assigneeId: number | null;
    dueDate: string;
    weight: number;
  }) => Promise<void>;
  updateTaskStatus: (taskId: number, status: TaskStatus) => Promise<void>;
  checkInAttendance: (payload: {
    projectId: number;
    method: 'gps' | 'qr' | 'manual';
    lat: string;
    lng: string;
    notes: string;
  }) => Promise<void>;
  checkOutAttendance: (attendanceId: number, lat: string, lng: string) => Promise<void>;
  submitAttendanceCorrection: (payload: {
    attendanceId: number;
    requestedCheckIn: string;
    requestedCheckOut: string;
    reason: string;
  }) => Promise<void>;
  reviewAttendanceCorrection: (id: number, status: 'approved' | 'rejected', reviewNote: string) => Promise<void>;
  recordInventoryTransaction: (payload: {
    materialId: number;
    locationId: number;
    targetLocationId?: number | null;
    projectId?: number | null;
    txType: 'IN' | 'OUT' | 'TRANSFER';
    quantity: number;
    notes: string;
  }) => Promise<void>;
  createMaterialRequest: (payload: {
    projectId: number;
    materialId: number;
    quantity: number;
    requiredDate: string;
    notes: string;
  }) => Promise<void>;
  transitionMaterialRequest: (id: number, nextStatus: MaterialRequestStatus, note: string) => Promise<void>;
  createStockOpname: (payload: {
    locationId: number;
    notes: string;
    items: { materialId: number; systemQty: number; physicalQty: number; notes: string }[];
  }) => Promise<void>;
  approveStockOpname: (sessionId: number) => Promise<void>;
  submitProgressReport: (payload: {
    projectId: number;
    taskId: number | null;
    reportDate: string;
    progressPercent: number;
    workerCount: number;
    weatherCondition: string;
    workSummary: string;
    materialUsageNote: string;
    obstacles: string;
    photoUrls: string[];
  }) => Promise<void>;
  reviewProgressReport: (id: number, status: ProgressReportStatus, reviewNote: string) => Promise<void>;
  createExpense: (payload: {
    projectId: number;
    category: 'material' | 'labor' | 'equipment' | 'kasbon' | 'vendor' | 'operational';
    description: string;
    vendorName: string;
    amountPlanned: number;
  }) => Promise<void>;
  updateExpenseStatus: (id: number, status: ExpenseStatus, note: string) => Promise<void>;
  createIssue: (payload: {
    projectId: number;
    title: string;
    category: 'technical' | 'material' | 'safety' | 'schedule' | 'weather';
    priority: 'low' | 'medium' | 'high' | 'critical';
    description: string;
  }) => Promise<void>;
  updateIssueStatus: (id: number, status: 'open' | 'investigating' | 'resolved' | 'closed', resolutionNote: string) => Promise<void>;
  addDocument: (payload: {
    projectId: number;
    title: string;
    docType: 'drawing' | 'floorplan' | 'contract' | 'rab' | 'invoice' | 'technical';
    version: string;
    fileUrl: string;
    notes: string;
  }) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  retryOfflineSync: () => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<AuthMode>('loading');
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [state, setState] = useState<WorkspaceState | null>(null);
  const [activeModule, setActiveModule] = useState<AppModule>('dashboard');
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [accessDeniedMessage, setAccessDeniedMessage] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueueItem[]>(() =>
    typeof window !== 'undefined' ? loadOfflineQueue() : [],
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 4000);
  };

  const fetchAuthenticatedWorkspace = async () => {
    const res = await authFetch('/api/workspace');
    const data = await res.json();
    if (res.status === 403) {
      setAccessDeniedMessage(data.error ?? 'Akses ditolak.');
      setMode('access_denied');
      return;
    }
    if (!res.ok) {
      throw new Error(data.error ?? 'Gagal memuat data workspace.');
    }
    setState(data);
    setMode(data.currentUser.onboarded ? 'authenticated' : 'onboarding');
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const sample = createSampleWorkspaceState();
      setState(sample);
      setMode('preview');
      return;
    }

    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setMode((prev) => (prev === 'preview' ? 'preview' : 'unauthenticated'));
        return;
      }
      try {
        await fetchAuthenticatedWorkspace();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal memuat workspace.');
        setMode('unauthenticated');
      }
    });

    return () => unsub();
  }, []);

  const loginWithGoogle = async () => {
    setError(null);
    setAccessDeniedMessage(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login Google dibatalkan atau gagal.');
    }
  };

  const enterPreviewMode = (role: UserRole = 'owner') => {
    setError(null);
    const sample = createSampleWorkspaceState();
    const matched = sample.profiles.find((p) => p.role === role) ?? sample.profiles[0];
    setState({ ...sample, currentUser: matched });
    setActiveModule('dashboard');
    setMode('preview');
  };

  const switchPreviewRole = (role: UserRole) => {
    if (!state) return;
    const matched = state.profiles.find((p) => p.role === role);
    const updatedCurrent = matched ?? {
      ...state.currentUser,
      role,
      displayName: `${state.currentUser.displayName.split(' ')[0]} (${role})`,
    };
    setState({ ...state, currentUser: updatedCurrent });
    setActiveModule('dashboard');
    showToast(`Tampilan beralih ke peran ${role.replace('_', ' ')}`);
  };

  const logout = async () => {
    if (mode === 'preview') {
      setState(null);
      setMode('unauthenticated');
      return;
    }
    await logOut();
    setState(null);
    setMode('unauthenticated');
  };

  const apiCall = async (url: string, method: string, body?: unknown) => {
    const res = await authFetch(url, {
      method,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error ?? 'Operasi gagal dijalankan.');
    }
    await fetchAuthenticatedWorkspace();
    return data;
  };

  const seedDatabase = async () => {
    if (mode === 'preview') return;
    await apiCall('/api/seed-workspace', 'POST');
    showToast('Data operasional awal dimuat ke PostgreSQL.');
  };

  const completeOnboarding = async (payload: {
    displayName: string;
    username: string;
    phone: string;
  }) => {
    if (mode === 'preview' && state) {
      setState({
        ...state,
        currentUser: { ...state.currentUser, ...payload, onboarded: true },
      });
      setMode('preview');
      return;
    }
    await apiCall('/api/onboarding', 'POST', payload);
    showToast('Profil onboarding berhasil disimpan.');
  };

  const inviteUser = async (payload: {
    email: string;
    role: UserRole;
    departmentId: number | null;
  }) => {
    if (mode === 'preview' && state) {
      const nextInv = {
        id: Date.now(),
        email: payload.email.toLowerCase(),
        role: payload.role,
        departmentId: payload.departmentId,
        status: 'pending' as const,
        createdAt: new Date().toISOString(),
      };
      setState({
        ...state,
        invitations: [nextInv, ...state.invitations],
        auditLogs: [
          {
            id: Date.now(),
            actorId: state.currentUser.id,
            actorName: state.currentUser.displayName,
            action: 'INVITE_USER',
            entityType: 'user_invitation',
            entityId: payload.email,
            summary: `${state.currentUser.displayName} mengundang ${payload.email} sebagai ${payload.role}`,
            createdAt: new Date().toISOString(),
          },
          ...state.auditLogs,
        ],
      });
      showToast(`Undangan dikirim ke ${payload.email}`);
      return;
    }
    await apiCall('/api/invitations', 'POST', payload);
    showToast(`Undangan dikirim ke ${payload.email}`);
  };

  const updateUserRole = async (
    profileId: number,
    role: UserRole,
    status?: 'active' | 'suspended',
  ) => {
    if (mode === 'preview' && state) {
      setState({
        ...state,
        profiles: state.profiles.map((p) =>
          p.id === profileId ? { ...p, role, status: status ?? p.status } : p,
        ),
      });
      showToast('Role & status pengguna diperbarui.');
      return;
    }
    await apiCall(`/api/users/${profileId}/role`, 'PATCH', { role, status });
    showToast('Role & status pengguna diperbarui.');
  };

  const createProject = async (payload: {
    code: string;
    name: string;
    clientName: string;
    location: string;
    category: 'construction' | 'renovation' | 'architecture' | 'interior';
    startDate: string;
    endDate: string;
    budgetPlanned: number;
  }) => {
    if (mode === 'preview' && state) {
      const newProj = {
        id: Date.now(),
        ...payload,
        status: 'active' as const,
        progressPercent: 0,
        managerId: state.currentUser.id,
        memberIds: [state.currentUser.id],
      };
      setState({
        ...state,
        projects: [newProj, ...state.projects],
      });
      showToast(`Proyek ${payload.name} berhasil dibuat.`);
      return;
    }
    await apiCall('/api/projects', 'POST', payload);
    showToast(`Proyek ${payload.name} berhasil dibuat.`);
  };

  const createTask = async (payload: {
    projectId: number;
    title: string;
    description: string;
    priority: TaskPriority;
    assigneeId: number | null;
    dueDate: string;
    weight: number;
  }) => {
    if (mode === 'preview' && state) {
      const newTask = {
        id: Date.now(),
        ...payload,
        milestoneId: null,
        status: 'todo' as const,
        progressPercent: 0,
      };
      const nextTasks = [newTask, ...state.tasks];
      const projTasks = nextTasks.filter((t) => t.projectId === payload.projectId);
      const nextPct = computeWeightedProjectProgress(projTasks);
      setState({
        ...state,
        tasks: nextTasks,
        projects: state.projects.map((p) =>
          p.id === payload.projectId ? { ...p, progressPercent: nextPct } : p,
        ),
      });
      showToast('Tugas baru ditambahkan.');
      return;
    }
    await apiCall('/api/tasks', 'POST', payload);
    showToast('Tugas baru ditambahkan.');
  };

  const updateTaskStatus = async (taskId: number, status: TaskStatus) => {
    if (mode === 'preview' && state) {
      const target = state.tasks.find((t) => t.id === taskId);
      if (!target) return;
      const nextTasks = state.tasks.map((t) =>
        t.id === taskId
          ? {
              ...t,
              status,
              progressPercent: status === 'completed' ? 100 : status === 'review' ? 90 : status === 'in_progress' ? 50 : 0,
            }
          : t,
      );
      const nextPct = computeWeightedProjectProgress(
        nextTasks.filter((t) => t.projectId === target.projectId),
      );
      setState({
        ...state,
        tasks: nextTasks,
        projects: state.projects.map((p) =>
          p.id === target.projectId ? { ...p, progressPercent: nextPct } : p,
        ),
      });
      showToast('Status tugas diperbarui.');
      return;
    }
    await apiCall(`/api/tasks/${taskId}`, 'PATCH', { status });
    showToast('Status tugas diperbarui.');
  };

  const checkInAttendance = async (payload: {
    projectId: number;
    method: 'gps' | 'qr' | 'manual';
    lat: string;
    lng: string;
    notes: string;
  }) => {
    const idempotencyKey = `att-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    if (!isOnline && mode === 'authenticated') {
      const nextQ = enqueueOfflineItem({
        id: idempotencyKey,
        kind: 'attendance_checkin',
        label: `Check-In Lapangan (${new Date().toLocaleTimeString('id-ID')})`,
        payload: { ...payload, idempotencyKey },
        createdAt: new Date().toISOString(),
        status: 'pending_sync',
      });
      setOfflineQueue(nextQ);
      showToast('Offline: Absensi disimpan di antrean sinkronisasi lokal.');
      return;
    }

    if (mode === 'preview' && state) {
      const workDate = new Date().toISOString().slice(0, 10);
      const activeOpen = state.attendanceRecords.find(
        (r) => r.profileId === state.currentUser.id && r.workDate === workDate && !r.checkOutAt,
      );
      if (activeOpen) {
        throw new Error('Anda sudah melakukan check-in hari ini. Silakan check-out terlebih dahulu.');
      }
      const newRec = {
        id: Date.now(),
        profileId: state.currentUser.id,
        projectId: payload.projectId,
        workDate,
        checkInAt: new Date().toISOString(),
        checkOutAt: null,
        checkInLat: payload.lat,
        checkInLng: payload.lng,
        checkOutLat: '',
        checkOutLng: '',
        method: payload.method,
        status: 'present' as const,
        notes: payload.notes,
        idempotencyKey,
        syncStatus: 'synced' as const,
      };
      setState({
        ...state,
        attendanceRecords: [newRec, ...state.attendanceRecords],
      });
      showToast('Absensi masuk berhasil dicatat.');
      return;
    }
    await apiCall('/api/attendance/check-in', 'POST', { ...payload, idempotencyKey });
    showToast('Absensi masuk berhasil dicatat.');
  };

  const checkOutAttendance = async (attendanceId: number, lat: string, lng: string) => {
    if (mode === 'preview' && state) {
      setState({
        ...state,
        attendanceRecords: state.attendanceRecords.map((r) =>
          r.id === attendanceId
            ? { ...r, checkOutAt: new Date().toISOString(), checkOutLat: lat, checkOutLng: lng }
            : r,
        ),
      });
      showToast('Absensi keluar berhasil dicatat.');
      return;
    }
    await apiCall('/api/attendance/check-out', 'POST', { attendanceId, lat, lng });
    showToast('Absensi keluar berhasil dicatat.');
  };

  const submitAttendanceCorrection = async (payload: {
    attendanceId: number;
    requestedCheckIn: string;
    requestedCheckOut: string;
    reason: string;
  }) => {
    if (mode === 'preview' && state) {
      setState({
        ...state,
        attendanceCorrections: [
          {
            id: Date.now(),
            ...payload,
            profileId: state.currentUser.id,
            status: 'pending',
            reviewedBy: null,
            reviewNote: '',
            createdAt: new Date().toISOString(),
          },
          ...state.attendanceCorrections,
        ],
      });
      showToast('Pengajuan koreksi absensi dikirim.');
      return;
    }
    await apiCall('/api/attendance/corrections', 'POST', payload);
    showToast('Pengajuan koreksi absensi dikirim.');
  };

  const reviewAttendanceCorrection = async (
    id: number,
    status: 'approved' | 'rejected',
    reviewNote: string,
  ) => {
    if (mode === 'preview' && state) {
      setState({
        ...state,
        attendanceCorrections: state.attendanceCorrections.map((c) =>
          c.id === id ? { ...c, status, reviewedBy: state.currentUser.id, reviewNote } : c,
        ),
      });
      showToast(`Koreksi absensi ${status === 'approved' ? 'disetujui' : 'ditolak'}.`);
      return;
    }
    await apiCall(`/api/attendance/corrections/${id}`, 'PATCH', { status, reviewNote });
    showToast(`Koreksi absensi ${status === 'approved' ? 'disetujui' : 'ditolak'}.`);
  };

  const recordInventoryTransaction = async (payload: {
    materialId: number;
    locationId: number;
    targetLocationId?: number | null;
    projectId?: number | null;
    txType: 'IN' | 'OUT' | 'TRANSFER';
    quantity: number;
    notes: string;
  }) => {
    if (mode === 'preview' && state) {
      const tx = {
        id: Date.now(),
        materialId: payload.materialId,
        locationId: payload.locationId,
        targetLocationId: payload.targetLocationId ?? null,
        projectId: payload.projectId ?? null,
        txType: payload.txType,
        quantity: payload.quantity,
        referenceType: 'manual_ledger',
        referenceId: null,
        notes: payload.notes,
        status: 'approved' as const,
        createdBy: state.currentUser.id,
        approvedBy: state.currentUser.id,
        createdAt: new Date().toISOString(),
      };
      setState({
        ...state,
        inventoryTransactions: [tx, ...state.inventoryTransactions],
      });
      showToast(`Transaksi stok ${payload.txType} tercatat ke ledger.`);
      return;
    }
    await apiCall('/api/inventory/transactions', 'POST', payload);
    showToast(`Transaksi stok ${payload.txType} tercatat ke ledger.`);
  };

  const createMaterialRequest = async (payload: {
    projectId: number;
    materialId: number;
    quantity: number;
    requiredDate: string;
    notes: string;
  }) => {
    const idempotencyKey = `mr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    if (!isOnline && mode === 'authenticated') {
      const nextQ = enqueueOfflineItem({
        id: idempotencyKey,
        kind: 'material_request',
        label: `Permintaan Material (${payload.quantity} unit)`,
        payload: { ...payload, idempotencyKey },
        createdAt: new Date().toISOString(),
        status: 'pending_sync',
      });
      setOfflineQueue(nextQ);
      showToast('Offline: Permintaan material masuk ke antrean lokal.');
      return;
    }

    if (mode === 'preview' && state) {
      const mat = state.materialItems.find((m) => m.id === payload.materialId);
      const mr = {
        id: Date.now(),
        requestNumber: `MR-${Date.now().toString().slice(-6)}`,
        projectId: payload.projectId,
        requesterId: state.currentUser.id,
        materialId: payload.materialId,
        quantity: payload.quantity,
        unit: mat?.unit ?? 'Unit',
        requiredDate: payload.requiredDate,
        notes: payload.notes,
        status: 'submitted' as const,
        pmApprovedBy: null,
        logisticsBy: null,
        createdAt: new Date().toISOString(),
        idempotencyKey,
      };
      setState({ ...state, materialRequests: [mr, ...state.materialRequests] });
      showToast(`Permintaan ${mr.requestNumber} berhasil diajukan.`);
      return;
    }
    await apiCall('/api/material-requests', 'POST', { ...payload, idempotencyKey });
    showToast('Permintaan material berhasil diajukan.');
  };

  const transitionMaterialRequest = async (
    id: number,
    nextStatus: MaterialRequestStatus,
    note: string,
  ) => {
    if (mode === 'preview' && state) {
      const mr = state.materialRequests.find((m) => m.id === id);
      if (!mr) return;
      let nextTxs = state.inventoryTransactions;
      if (nextStatus === 'issued') {
        const central = state.stockLocations.find((l) => l.type === 'central_warehouse');
        const site = state.stockLocations.find((l) => l.projectId === mr.projectId);
        if (central) {
          nextTxs = [
            {
              id: Date.now(),
              materialId: mr.materialId,
              locationId: central.id,
              targetLocationId: site?.id ?? null,
              projectId: mr.projectId,
              txType: site ? 'TRANSFER' : 'OUT',
              quantity: mr.quantity,
              referenceType: 'material_request',
              referenceId: mr.id,
              notes: `Pengeluaran material untuk ${mr.requestNumber}`,
              status: 'approved',
              createdBy: state.currentUser.id,
              approvedBy: state.currentUser.id,
              createdAt: new Date().toISOString(),
            },
            ...nextTxs,
          ];
        }
      }
      setState({
        ...state,
        inventoryTransactions: nextTxs,
        materialRequests: state.materialRequests.map((m) =>
          m.id === id
            ? {
                ...m,
                status: nextStatus,
                pmApprovedBy: nextStatus === 'pm_approved' ? state.currentUser.id : m.pmApprovedBy,
                logisticsBy: nextStatus === 'issued' ? state.currentUser.id : m.logisticsBy,
              }
            : m,
        ),
        auditLogs: [
          {
            id: Date.now(),
            actorId: state.currentUser.id,
            actorName: state.currentUser.displayName,
            action: `MR_${nextStatus.toUpperCase()}`,
            entityType: 'material_request',
            entityId: mr.requestNumber,
            summary: `${state.currentUser.displayName} memproses ${mr.requestNumber} ke ${nextStatus}${note ? ` (${note})` : ''}`,
            createdAt: new Date().toISOString(),
          },
          ...state.auditLogs,
        ],
      });
      showToast(`Status ${mr.requestNumber} diperbarui.`);
      return;
    }
    await apiCall(`/api/material-requests/${id}/transition`, 'PATCH', { nextStatus, note });
    showToast('Status permintaan material diperbarui.');
  };

  const createStockOpname = async (payload: {
    locationId: number;
    notes: string;
    items: { materialId: number; systemQty: number; physicalQty: number; notes: string }[];
  }) => {
    if (mode === 'preview' && state) {
      const session = {
        id: Date.now(),
        sessionCode: `OPN-${Date.now().toString().slice(-6)}`,
        locationId: payload.locationId,
        conductedBy: state.currentUser.id,
        status: 'submitted' as const,
        notes: payload.notes,
        reviewedBy: null,
        createdAt: new Date().toISOString(),
        items: payload.items.map((item, i) => ({
          id: Date.now() + i,
          materialId: item.materialId,
          systemQty: item.systemQty,
          physicalQty: item.physicalQty,
          varianceQty: computeOpnameVariance(item.systemQty, item.physicalQty),
          notes: item.notes,
        })),
      };
      setState({
        ...state,
        stockOpnameSessions: [session, ...state.stockOpnameSessions],
      });
      showToast(`Sesi stock opname ${session.sessionCode} dikirim.`);
      return;
    }
    await apiCall('/api/stock-opname', 'POST', payload);
    showToast('Sesi stock opname berhasil dikirim.');
  };

  const approveStockOpname = async (sessionId: number) => {
    if (mode === 'preview' && state) {
      const session = state.stockOpnameSessions.find((s) => s.id === sessionId);
      if (!session) return;
      const adjustments = session.items
        .filter((i) => i.varianceQty !== 0)
        .map((i, idx) => ({
          id: Date.now() + idx,
          materialId: i.materialId,
          locationId: session.locationId,
          targetLocationId: null,
          projectId: null,
          txType: 'ADJUSTMENT' as const,
          quantity: i.varianceQty,
          referenceType: 'stock_opname',
          referenceId: session.id,
          notes: `Penyesuaian Stock Opname ${session.sessionCode}`,
          status: 'approved' as const,
          createdBy: session.conductedBy,
          approvedBy: state.currentUser.id,
          createdAt: new Date().toISOString(),
        }));

      setState({
        ...state,
        inventoryTransactions: [...adjustments, ...state.inventoryTransactions],
        stockOpnameSessions: state.stockOpnameSessions.map((s) =>
          s.id === sessionId ? { ...s, status: 'approved', reviewedBy: state.currentUser.id } : s,
        ),
        auditLogs: [
          {
            id: Date.now(),
            actorId: state.currentUser.id,
            actorName: state.currentUser.displayName,
            action: 'OPNAME_APPROVED',
            entityType: 'stock_opname',
            entityId: session.sessionCode,
            summary: `${state.currentUser.displayName} menyetujui Stock Opname ${session.sessionCode}`,
            createdAt: new Date().toISOString(),
          },
          ...state.auditLogs,
        ],
      });
      showToast(`Stock Opname ${session.sessionCode} disetujui & stok disesuaikan.`);
      return;
    }
    await apiCall(`/api/stock-opname/${sessionId}/approve`, 'POST');
    showToast('Stock Opname disetujui & stok disesuaikan.');
  };

  const submitProgressReport = async (payload: {
    projectId: number;
    taskId: number | null;
    reportDate: string;
    progressPercent: number;
    workerCount: number;
    weatherCondition: string;
    workSummary: string;
    materialUsageNote: string;
    obstacles: string;
    photoUrls: string[];
  }) => {
    const idempotencyKey = `prg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    if (!isOnline && mode === 'authenticated') {
      const nextQ = enqueueOfflineItem({
        id: idempotencyKey,
        kind: 'progress_report',
        label: `Laporan Progres (${payload.progressPercent}%)`,
        payload: { ...payload, idempotencyKey },
        createdAt: new Date().toISOString(),
        status: 'pending_sync',
      });
      setOfflineQueue(nextQ);
      showToast('Offline: Laporan progres disimpan untuk sinkronisasi otomatis.');
      return;
    }

    if (mode === 'preview' && state) {
      const newReport = {
        id: Date.now(),
        ...payload,
        authorId: state.currentUser.id,
        status: 'submitted' as const,
        reviewedBy: null,
        reviewNote: '',
        createdAt: new Date().toISOString(),
        idempotencyKey,
      };
      setState({
        ...state,
        progressReports: [newReport, ...state.progressReports],
      });
      showToast('Laporan progres harian berhasil dikirim.');
      return;
    }
    await apiCall('/api/progress-reports', 'POST', { ...payload, idempotencyKey });
    showToast('Laporan progres harian berhasil dikirim.');
  };

  const reviewProgressReport = async (
    id: number,
    status: ProgressReportStatus,
    reviewNote: string,
  ) => {
    if (mode === 'preview' && state) {
      setState({
        ...state,
        progressReports: state.progressReports.map((r) =>
          r.id === id ? { ...r, status, reviewedBy: state.currentUser.id, reviewNote } : r,
        ),
        auditLogs: [
          {
            id: Date.now(),
            actorId: state.currentUser.id,
            actorName: state.currentUser.displayName,
            action: `PROGRESS_${status.toUpperCase()}`,
            entityType: 'progress_report',
            entityId: String(id),
            summary: `${state.currentUser.displayName} memberi status ${status} pada laporan progres #${id}`,
            createdAt: new Date().toISOString(),
          },
          ...state.auditLogs,
        ],
      });
      showToast(`Laporan progres ${status === 'approved' ? 'disetujui' : 'diminta revisi'}.`);
      return;
    }
    await apiCall(`/api/progress-reports/${id}/review`, 'PATCH', { status, reviewNote });
    showToast(`Laporan progres ${status === 'approved' ? 'disetujui' : 'diminta revisi'}.`);
  };

  const createExpense = async (payload: {
    projectId: number;
    category: 'material' | 'labor' | 'equipment' | 'kasbon' | 'vendor' | 'operational';
    description: string;
    vendorName: string;
    amountPlanned: number;
  }) => {
    if (mode === 'preview' && state) {
      const exp = {
        id: Date.now(),
        expenseNumber: `EXP-${Date.now().toString().slice(-6)}`,
        ...payload,
        amountPaid: 0,
        status: 'proposed' as const,
        requestedBy: state.currentUser.id,
        approvedBy: null,
        createdAt: new Date().toISOString(),
      };
      setState({ ...state, expenses: [exp, ...state.expenses] });
      showToast(`Pengajuan ${exp.expenseNumber} tercatat.`);
      return;
    }
    await apiCall('/api/expenses', 'POST', payload);
    showToast('Pengajuan biaya berhasil dikirim.');
  };

  const updateExpenseStatus = async (id: number, status: ExpenseStatus, note: string) => {
    if (mode === 'preview' && state) {
      setState({
        ...state,
        expenses: state.expenses.map((e) =>
          e.id === id
            ? {
                ...e,
                status,
                approvedBy: state.currentUser.id,
                amountPaid: status === 'paid' ? e.amountPlanned : e.amountPaid,
              }
            : e,
        ),
        auditLogs: [
          {
            id: Date.now(),
            actorId: state.currentUser.id,
            actorName: state.currentUser.displayName,
            action: `EXPENSE_${status.toUpperCase()}`,
            entityType: 'expense',
            entityId: String(id),
            summary: `${state.currentUser.displayName} memproses pengeluaran #${id} -> ${status}${note ? ` (${note})` : ''}`,
            createdAt: new Date().toISOString(),
          },
          ...state.auditLogs,
        ],
      });
      showToast(`Status pengeluaran diperbarui ke ${status}.`);
      return;
    }
    await apiCall(`/api/expenses/${id}/status`, 'PATCH', { status, note });
    showToast('Status pengeluaran diperbarui.');
  };

  const createIssue = async (payload: {
    projectId: number;
    title: string;
    category: 'technical' | 'material' | 'safety' | 'schedule' | 'weather';
    priority: 'low' | 'medium' | 'high' | 'critical';
    description: string;
  }) => {
    if (mode === 'preview' && state) {
      setState({
        ...state,
        issues: [
          {
            id: Date.now(),
            ...payload,
            reportedBy: state.currentUser.id,
            assigneeId: null,
            status: 'open',
            resolutionNote: '',
            createdAt: new Date().toISOString(),
          },
          ...state.issues,
        ],
      });
      showToast('Kendala proyek berhasil dicatat.');
      return;
    }
    await apiCall('/api/issues', 'POST', payload);
    showToast('Kendala proyek berhasil dicatat.');
  };

  const updateIssueStatus = async (
    id: number,
    status: 'open' | 'investigating' | 'resolved' | 'closed',
    resolutionNote: string,
  ) => {
    if (mode === 'preview' && state) {
      setState({
        ...state,
        issues: state.issues.map((i) =>
          i.id === id ? { ...i, status, resolutionNote } : i,
        ),
      });
      showToast('Status kendala diperbarui.');
      return;
    }
    await apiCall(`/api/issues/${id}`, 'PATCH', { status, resolutionNote });
    showToast('Status kendala diperbarui.');
  };

  const addDocument = async (payload: {
    projectId: number;
    title: string;
    docType: 'drawing' | 'floorplan' | 'contract' | 'rab' | 'invoice' | 'technical';
    version: string;
    fileUrl: string;
    notes: string;
  }) => {
    if (mode === 'preview' && state) {
      setState({
        ...state,
        documents: [
          {
            id: Date.now(),
            ...payload,
            fileSizeKb: 420,
            uploadedBy: state.currentUser.id,
            createdAt: new Date().toISOString(),
          },
          ...state.documents,
        ],
      });
      showToast('Dokumen proyek berhasil diunggah.');
      return;
    }
    await apiCall('/api/documents', 'POST', payload);
    showToast('Dokumen proyek berhasil diunggah.');
  };

  const markAllNotificationsRead = async () => {
    if (mode === 'preview' && state) {
      setState({
        ...state,
        notifications: state.notifications.map((n) => ({ ...n, isRead: true })),
      });
      return;
    }
    await apiCall('/api/notifications/read-all', 'PATCH');
  };

  const retryOfflineSync = async () => {
    if (!isOnline || mode !== 'authenticated') return;
    const queue = loadOfflineQueue();
    for (const item of queue) {
      try {
        if (item.kind === 'attendance_checkin') {
          await apiCall('/api/attendance/check-in', 'POST', item.payload);
        } else if (item.kind === 'progress_report') {
          await apiCall('/api/progress-reports', 'POST', item.payload);
        } else if (item.kind === 'material_request') {
          await apiCall('/api/material-requests', 'POST', item.payload);
        }
        setOfflineQueue(removeOfflineItem(item.id));
      } catch (err) {
        setOfflineQueue(
          markOfflineItemFailed(
            item.id,
            err instanceof Error ? err.message : 'Gagal sinkronisasi',
          ),
        );
      }
    }
    showToast('Antrean sinkronisasi selesai diproses.');
  };

  return (
    <WorkspaceContext.Provider
      value={{
        mode,
        firebaseUser,
        state,
        activeModule,
        setActiveModule,
        selectedProjectId,
        setSelectedProjectId,
        error,
        clearError: () => setError(null),
        toast,
        clearToast: () => setToast(null),
        accessDeniedMessage,
        isOnline,
        offlineQueue,
        loginWithGoogle,
        enterPreviewMode,
        switchPreviewRole,
        logout,
        seedDatabase,
        completeOnboarding,
        inviteUser,
        updateUserRole,
        createProject,
        createTask,
        updateTaskStatus,
        checkInAttendance,
        checkOutAttendance,
        submitAttendanceCorrection,
        reviewAttendanceCorrection,
        recordInventoryTransaction,
        createMaterialRequest,
        transitionMaterialRequest,
        createStockOpname,
        approveStockOpname,
        submitProgressReport,
        reviewProgressReport,
        createExpense,
        updateExpenseStatus,
        createIssue,
        updateIssueStatus,
        addDocument,
        markAllNotificationsRead,
        retryOfflineSync,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return ctx;
}
