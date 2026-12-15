import React, { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Briefcase,
  Building2,
  CheckSquare,
  ClipboardCheck,
  Clock,
  FileText,
  FolderOpen,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  RefreshCw,
  TrendingUp,
  UserCircle,
  Users,
  Wallet,
  WifiOff,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import {
  canAccessModule,
  getMobileBottomNav,
  ROLE_LABELS,
} from '../../domain/rbac';
import { USER_ROLES } from '../../domain/validators';
import type { AppModule, UserRole } from '../../domain/types';
import { SafeImage, SuccessToast } from '../ui/Primitives';

const MODULE_META: Record<
  AppModule,
  { label: string; icon: React.ComponentType<{ className?: string }> }
> = {
  dashboard: { label: 'Dashboard', icon: LayoutDashboard },
  projects: { label: 'Proyek', icon: Briefcase },
  tasks: { label: 'Tugas', icon: CheckSquare },
  attendance: { label: 'Absensi', icon: Clock },
  inventory: { label: 'Inventori', icon: Package },
  progress: { label: 'Progres', icon: TrendingUp },
  approvals: { label: 'Approval', icon: ClipboardCheck },
  finance: { label: 'Keuangan', icon: Wallet },
  documents: { label: 'Dokumen', icon: FolderOpen },
  issues: { label: 'Kendala', icon: AlertTriangle },
  team: { label: 'Tim & RBAC', icon: Users },
  reports: { label: 'Laporan', icon: FileText },
  notifications: { label: 'Notifikasi', icon: Bell },
  audit: { label: 'Audit Log', icon: History },
  profile: { label: 'Profil', icon: UserCircle },
};

const NAV_ORDER: AppModule[] = [
  'dashboard',
  'projects',
  'tasks',
  'attendance',
  'progress',
  'inventory',
  'approvals',
  'finance',
  'documents',
  'issues',
  'team',
  'reports',
  'audit',
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    mode,
    state,
    activeModule,
    setActiveModule,
    switchPreviewRole,
    seedDatabase,
    logout,
    toast,
    clearToast,
    isOnline,
    offlineQueue,
    retryOfflineSync,
  } = useWorkspace();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [seeding, setSeeding] = useState(false);

  if (!state) return null;
  const user = state.currentUser;
  const visibleNav = NAV_ORDER.filter((mod) => canAccessModule(user.role, mod));
  const bottomNav = getMobileBottomNav(user.role);
  const unreadNotifs = state.notifications.filter((n) => !n.isRead).length;
  const activeMeta = MODULE_META[activeModule];

  const handleNavClick = (mod: AppModule) => {
    setActiveModule(mod);
    setDrawerOpen(false);
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedDatabase();
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F5F1] text-[#202923] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:fixed lg:inset-y-0 bg-white border-r border-[#E2E5DC] z-30">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-[#E2E5DC]">
          <div className="w-8 h-8 rounded-lg bg-[#202923] text-white flex items-center justify-center shrink-0">
            <Building2 className="w-4 h-4" />
          </div>
          <span className="font-display text-base font-bold tracking-tight whitespace-nowrap">
            RUANG REKA
          </span>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Menu Utama">
          {visibleNav.map((mod) => {
            const meta = MODULE_META[mod];
            const Icon = meta.icon;
            const active = activeModule === mod;
            return (
              <button
                key={mod}
                type="button"
                onClick={() => handleNavClick(mod)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#202923] text-white'
                    : 'text-[#556159] hover:bg-[#F4F5F1] hover:text-[#202923]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{meta.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#E2E5DC] space-y-2">
          <button
            type="button"
            onClick={() => handleNavClick('profile')}
            className="w-full flex items-center gap-2.5 p-2 rounded-lg hover:bg-[#F4F5F1] text-left cursor-pointer"
          >
            <SafeImage
              src={user.avatarUrl}
              alt={user.displayName}
              className="w-9 h-9 rounded-full object-cover shrink-0 bg-[#ECEFE8]"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-[#202923] truncate">{user.displayName}</p>
              <p className="text-xs text-[#5E6961] truncate">{ROLE_LABELS[user.role]}</p>
            </div>
          </button>
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-[#5E6961] hover:text-[#8E2622] hover:bg-[#FDF3F2] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar Workspace</span>
          </button>
        </div>
      </aside>

      {/* Mobile Slide-In Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#202923]/40 backdrop-blur-[2px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative w-72 max-w-[82vw] bg-white h-full flex flex-col border-r border-[#E2E5DC] z-10">
            <div className="h-14 px-4 flex items-center justify-between border-b border-[#E2E5DC]">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#202923] text-white flex items-center justify-center">
                  <Building2 className="w-4 h-4" />
                </div>
                <span className="font-display text-base font-bold">RUANG REKA</span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Tutup menu navigasi"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#556159]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
              {visibleNav.map((mod) => {
                const meta = MODULE_META[mod];
                const Icon = meta.icon;
                const active = activeModule === mod;
                return (
                  <button
                    key={mod}
                    type="button"
                    onClick={() => handleNavClick(mod)}
                    className={`w-full min-h-[44px] flex items-center gap-3 px-3 rounded-lg text-sm font-medium transition-colors ${
                      active ? 'bg-[#202923] text-white' : 'text-[#556159] hover:bg-[#F4F5F1]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{meta.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="p-3 border-t border-[#E2E5DC]">
              <button
                type="button"
                onClick={logout}
                className="w-full min-h-[44px] flex items-center gap-2 px-3 rounded-lg text-sm font-medium text-[#8E2622] hover:bg-[#FDF3F2]"
              >
                <LogOut className="w-4 h-4" />
                <span>Keluar</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-60 flex flex-col min-w-0">
        {/* Top Bar (Clean 3-Zone Contract) */}
        <header className="sticky top-0 z-20 h-14 lg:h-16 bg-white/95 backdrop-blur-sm border-b border-[#E2E5DC] px-4 lg:px-8 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center rounded-lg text-[#202923] hover:bg-[#F4F5F1] shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <span className="hidden sm:inline text-xs text-[#5E6961] whitespace-nowrap">
                Ruang Reka
              </span>
              <span className="hidden sm:inline text-xs text-[#C2C8BC]">/</span>
              <h1 className="font-display text-base lg:text-lg font-bold text-[#202923] truncate">
                {activeMeta.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {mode === 'preview' && (
              <div className="flex items-center gap-1.5">
                <label htmlFor="role-switcher" className="hidden md:inline text-xs text-[#5E6961]">
                  Peran:
                </label>
                <select
                  id="role-switcher"
                  aria-label="Simulasi Peran"
                  value={user.role}
                  onChange={(e) => switchPreviewRole(e.target.value as UserRole)}
                  className="h-9 max-w-[132px] sm:max-w-none truncate px-2 sm:px-2.5 rounded-lg border border-[#D4D9CD] bg-[#F4F5F1] text-xs font-medium text-[#202923] focus:outline-none focus:border-[#202923] cursor-pointer"
                >
                  {USER_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {mode === 'authenticated' &&
              state.projects.length === 0 &&
              (user.role === 'owner' || user.role === 'super_admin') && (
                <button
                  type="button"
                  onClick={handleSeed}
                  disabled={seeding}
                  className="h-9 px-3 rounded-lg bg-[#202923] text-white text-xs font-medium hover:bg-[#313E36] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {seeding ? 'Memuat...' : 'Muat Data Awal'}
                </button>
              )}

            <button
              type="button"
              onClick={() => handleNavClick('notifications')}
              aria-label={`Notifikasi (${unreadNotifs} belum dibaca)`}
              className="relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#556159] hover:bg-[#F4F5F1] cursor-pointer"
            >
              <Bell className="w-5 h-5" />
              {unreadNotifs > 0 && (
                <span className="absolute top-2 right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#C47B52] text-white text-[10px] font-mono font-semibold flex items-center justify-center">
                  {unreadNotifs}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Offline / Sync Queue Banner (only when needed) */}
        {(!isOnline || offlineQueue.length > 0) && (
          <div className="bg-[#FDF8F4] border-b border-[#EBD5C5] px-4 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#8A4E2E]">
            <div className="flex items-center gap-2">
              <WifiOff className="w-4 h-4 shrink-0" />
              <span>
                {!isOnline
                  ? 'Koneksi offline: Perubahan lapangan disimpan dalam antrean lokal.'
                  : `${offlineQueue.length} item lapangan menunggu sinkronisasi ke server.`}
              </span>
            </div>
            {isOnline && offlineQueue.length > 0 && (
              <button
                type="button"
                onClick={retryOfflineSync}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-[#C47B52] text-white font-medium cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Sinkronkan Sekarang</span>
              </button>
            )}
          </div>
        )}

        {/* Content Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navigasi Bawah"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E2E5DC] pb-safe"
      >
        <div
          className="grid h-16 items-center"
          style={{ gridTemplateColumns: `repeat(${bottomNav.length}, minmax(0, 1fr))` }}
        >
          {bottomNav.map((item) => {
            const meta = MODULE_META[item.module];
            const Icon = meta.icon;
            const active = activeModule === item.module;
            return (
              <button
                key={item.module}
                type="button"
                onClick={() => handleNavClick(item.module)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                  active ? 'text-[#202923]' : 'text-[#6C7770]'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.2]' : 'stroke-[1.75]'}`} />
                <span className="truncate max-w-full px-1">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {toast && <SuccessToast message={toast} onDismiss={clearToast} />}
    </div>
  );
}
