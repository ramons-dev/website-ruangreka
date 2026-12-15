import type { AppModule, PermissionAction, Project, UserProfile, UserRole } from './types';

export const ROLE_LABELS: Record<UserRole, string> = {
  owner: 'Owner / Director',
  super_admin: 'Super Admin',
  manager: 'Manager',
  project_manager: 'Project Manager',
  supervisor: 'Pengawas Lapangan',
  logistics: 'Logistik',
  finance: 'Finance',
  designer: 'Desainer',
  worker: 'Tukang / Pekerja',
};

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  owner: 'Ringkasan strategis perusahaan, seluruh proyek, laporan, dan keuangan.',
  super_admin: 'Pengaturan pengguna, role, izin akses, departemen, dan audit sistem.',
  manager: 'Pemantauan operasional proyek, progres, karyawan, dan anggaran.',
  project_manager: 'Pengelolaan proyek, tugas, timeline, peninjauan progres, dan approval.',
  supervisor: 'Laporan progres harian, dokumentasi foto, kendala, dan permintaan material.',
  logistics: 'Master material, stok masuk/keluar, stock opname, dan pengiriman material.',
  finance: 'Anggaran RAB, pengeluaran proyek, kasbon, dan pembayaran vendor.',
  designer: 'Tugas desain, gambar kerja, revisi, dan dokumen teknis.',
  worker: 'Absensi lapangan, jadwal kerja, dan daftar tugas yang ditugaskan.',
};

const MODULE_MATRIX: Record<UserRole, AppModule[]> = {
  owner: [
    'dashboard',
    'projects',
    'tasks',
    'attendance',
    'inventory',
    'progress',
    'approvals',
    'finance',
    'documents',
    'issues',
    'team',
    'reports',
    'notifications',
    'audit',
    'profile',
  ],
  super_admin: [
    'dashboard',
    'projects',
    'tasks',
    'attendance',
    'inventory',
    'progress',
    'approvals',
    'finance',
    'documents',
    'issues',
    'team',
    'reports',
    'notifications',
    'audit',
    'profile',
  ],
  manager: [
    'dashboard',
    'projects',
    'tasks',
    'attendance',
    'inventory',
    'progress',
    'approvals',
    'finance',
    'documents',
    'issues',
    'team',
    'reports',
    'notifications',
    'profile',
  ],
  project_manager: [
    'dashboard',
    'projects',
    'tasks',
    'attendance',
    'inventory',
    'progress',
    'approvals',
    'finance',
    'documents',
    'issues',
    'team',
    'reports',
    'notifications',
    'profile',
  ],
  supervisor: [
    'dashboard',
    'projects',
    'tasks',
    'attendance',
    'inventory',
    'progress',
    'issues',
    'documents',
    'notifications',
    'profile',
  ],
  logistics: [
    'dashboard',
    'projects',
    'attendance',
    'inventory',
    'approvals',
    'documents',
    'reports',
    'notifications',
    'profile',
  ],
  finance: [
    'dashboard',
    'projects',
    'attendance',
    'approvals',
    'finance',
    'documents',
    'reports',
    'notifications',
    'profile',
  ],
  designer: [
    'dashboard',
    'projects',
    'tasks',
    'attendance',
    'documents',
    'issues',
    'notifications',
    'profile',
  ],
  worker: ['dashboard', 'projects', 'tasks', 'attendance', 'notifications', 'profile'],
};

const PERMISSIONS: Record<UserRole, Record<string, PermissionAction[]>> = {
  owner: {
    '*': ['view', 'create', 'update', 'approve', 'export'],
  },
  super_admin: {
    '*': ['view', 'create', 'update', 'delete', 'approve', 'export', 'manage'],
  },
  manager: {
    projects: ['view', 'create', 'update', 'export'],
    tasks: ['view', 'create', 'update'],
    attendance: ['view', 'approve', 'export'],
    inventory: ['view', 'export'],
    progress: ['view', 'approve', 'export'],
    approvals: ['view', 'approve'],
    finance: ['view', 'approve', 'export'],
    documents: ['view', 'create'],
    issues: ['view', 'create', 'update'],
    team: ['view'],
    reports: ['view', 'export'],
  },
  project_manager: {
    projects: ['view', 'create', 'update'],
    tasks: ['view', 'create', 'update', 'delete'],
    attendance: ['view', 'approve'],
    inventory: ['view', 'create', 'approve'],
    progress: ['view', 'approve'],
    approvals: ['view', 'approve'],
    finance: ['view', 'create'],
    documents: ['view', 'create', 'update'],
    issues: ['view', 'create', 'update'],
    team: ['view'],
    reports: ['view', 'export'],
  },
  supervisor: {
    projects: ['view'],
    tasks: ['view', 'update'],
    attendance: ['view', 'create'],
    inventory: ['view', 'create'],
    progress: ['view', 'create', 'update'],
    issues: ['view', 'create', 'update'],
    documents: ['view', 'create'],
  },
  logistics: {
    projects: ['view'],
    attendance: ['view', 'create'],
    inventory: ['view', 'create', 'update', 'manage'],
    approvals: ['view', 'approve'],
    documents: ['view'],
    reports: ['view', 'export'],
  },
  finance: {
    projects: ['view'],
    attendance: ['view', 'create'],
    approvals: ['view', 'approve'],
    finance: ['view', 'create', 'update', 'approve', 'export'],
    documents: ['view', 'create'],
    reports: ['view', 'export'],
  },
  designer: {
    projects: ['view'],
    tasks: ['view', 'create', 'update'],
    attendance: ['view', 'create'],
    documents: ['view', 'create', 'update'],
    issues: ['view', 'create'],
  },
  worker: {
    projects: ['view'],
    tasks: ['view', 'update'],
    attendance: ['view', 'create'],
  },
};

export function canAccessModule(role: UserRole, module: AppModule): boolean {
  return MODULE_MATRIX[role]?.includes(module) ?? false;
}

export function hasPermission(
  role: UserRole,
  module: AppModule | string,
  action: PermissionAction,
): boolean {
  const rolePerms = PERMISSIONS[role];
  if (!rolePerms) return false;
  if (rolePerms['*']?.includes(action)) return true;
  return rolePerms[module]?.includes(action) ?? false;
}

export function isCompanyWideRole(role: UserRole): boolean {
  return (
    role === 'owner' ||
    role === 'super_admin' ||
    role === 'manager' ||
    role === 'finance' ||
    role === 'logistics'
  );
}

export function filterAccessibleProjects(user: UserProfile, projects: Project[]): Project[] {
  if (isCompanyWideRole(user.role)) {
    return projects;
  }
  return projects.filter(
    (project) => project.managerId === user.id || project.memberIds.includes(user.id),
  );
}

export function canAccessProject(user: UserProfile, project: Project): boolean {
  if (isCompanyWideRole(user.role)) return true;
  return project.managerId === user.id || project.memberIds.includes(user.id);
}

export function getMobileBottomNav(role: UserRole): { module: AppModule; label: string }[] {
  switch (role) {
    case 'worker':
      return [
        { module: 'dashboard', label: 'Beranda' },
        { module: 'tasks', label: 'Tugas' },
        { module: 'attendance', label: 'Absensi' },
        { module: 'profile', label: 'Profil' },
      ];
    case 'supervisor':
      return [
        { module: 'dashboard', label: 'Beranda' },
        { module: 'progress', label: 'Progres' },
        { module: 'attendance', label: 'Absensi' },
        { module: 'inventory', label: 'Material' },
        { module: 'profile', label: 'Profil' },
      ];
    case 'logistics':
      return [
        { module: 'dashboard', label: 'Beranda' },
        { module: 'inventory', label: 'Stok' },
        { module: 'approvals', label: 'Permintaan' },
        { module: 'reports', label: 'Laporan' },
        { module: 'profile', label: 'Profil' },
      ];
    case 'finance':
      return [
        { module: 'dashboard', label: 'Beranda' },
        { module: 'finance', label: 'Keuangan' },
        { module: 'approvals', label: 'Approval' },
        { module: 'reports', label: 'Laporan' },
        { module: 'profile', label: 'Profil' },
      ];
    default:
      return [
        { module: 'dashboard', label: 'Beranda' },
        { module: 'projects', label: 'Proyek' },
        { module: 'approvals', label: 'Approval' },
        { module: 'attendance', label: 'Absensi' },
        { module: 'profile', label: 'Profil' },
      ];
  }
}

export function canManageUsers(role: UserRole): boolean {
  return role === 'super_admin' || role === 'owner';
}
