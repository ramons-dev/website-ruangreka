import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Package,
  Plus,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { ROLE_LABELS } from '../../domain/rbac';
import {
  computeProjectFinancialSummary,
  computeStockBalances,
  formatCurrencyIDR,
  getTotalStockForMaterial,
} from '../../domain/workflows';
import {
  MetaLine,
  PrimaryButton,
  SecondaryButton,
  SectionHeader,
  StatusText,
  SurfaceCard,
} from '../../components/ui/Primitives';

export function DashboardView() {
  const { state, setActiveModule, setSelectedProjectId } = useWorkspace();
  if (!state) return null;

  const user = state.currentUser;
  const activeProjects = state.projects.filter((p) => p.status === 'active');
  const completedProjects = state.projects.filter((p) => p.status === 'completed');

  const todayStr = new Date().toISOString().slice(0, 10);
  const myOpenAttendance = state.attendanceRecords.find(
    (r) => r.profileId === user.id && r.workDate === todayStr && !r.checkOutAt,
  );
  const presentTodayCount = new Set(
    state.attendanceRecords.filter((r) => r.workDate === todayStr).map((r) => r.profileId),
  ).size;

  const pendingMRs = state.materialRequests.filter(
    (m) => m.status === 'submitted' || m.status === 'pm_approved',
  );
  const pendingProgress = state.progressReports.filter((r) => r.status === 'submitted');
  const pendingExpenses = state.expenses.filter((e) => e.status === 'proposed');
  const pendingOpnames = state.stockOpnameSessions.filter((s) => s.status === 'submitted');
  const pendingCorrections = state.attendanceCorrections.filter((c) => c.status === 'pending');

  const totalPendingApprovals =
    pendingMRs.length +
    pendingProgress.length +
    pendingExpenses.length +
    pendingOpnames.length +
    pendingCorrections.length;

  const lowStockItems = state.materialItems.filter(
    (item) => getTotalStockForMaterial(state.inventoryTransactions, item.id) <= item.minStock,
  );

  const totalBudget = state.projects.reduce((sum, p) => sum + p.budgetPlanned, 0);
  const financialSummary = computeProjectFinancialSummary(totalBudget, state.expenses);

  const openProject = (projectId: number) => {
    setSelectedProjectId(projectId);
    setActiveModule('projects');
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title={`Halo, ${user.displayName.split(' ')[0]}`}
        subtitle={`${ROLE_LABELS[user.role]} · ${new Date().toLocaleDateString('id-ID', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })}`}
        action={
          user.role === 'supervisor' ? (
            <PrimaryButton onClick={() => setActiveModule('progress')}>
              <Plus className="w-4 h-4" />
              <span>Laporan Progres</span>
            </PrimaryButton>
          ) : user.role === 'worker' ? (
            <PrimaryButton onClick={() => setActiveModule('attendance')}>
              <Clock className="w-4 h-4" />
              <span>{myOpenAttendance ? 'Check-Out Kerja' : 'Check-In Sekarang'}</span>
            </PrimaryButton>
          ) : user.role === 'logistics' ? (
            <PrimaryButton onClick={() => setActiveModule('inventory')}>
              <Package className="w-4 h-4" />
              <span>Kelola Stok &amp; Opname</span>
            </PrimaryButton>
          ) : (
            <PrimaryButton onClick={() => setActiveModule('approvals')}>
              <ClipboardCheck className="w-4 h-4" />
              <span>Approval ({totalPendingApprovals})</span>
            </PrimaryButton>
          )
        }
      />

      {/* Role-Specific Primary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {(user.role === 'owner' ||
          user.role === 'super_admin' ||
          user.role === 'manager' ||
          user.role === 'project_manager') && (
          <>
            <SurfaceCard className="p-4 sm:p-5">
              <div className="flex items-center justify-between text-xs text-[#5E6961]">
                <span>Proyek Aktif</span>
                <Briefcase className="w-4 h-4 text-[#8FA8BB]" />
              </div>
              <p className="font-display text-2xl sm:text-3xl font-bold tabular-nums mt-2">
                {activeProjects.length}
              </p>
              <MetaLine items={[`${completedProjects.length} selesai`, `${state.projects.length} total`]} />
            </SurfaceCard>

            <SurfaceCard className="p-4 sm:p-5">
              <div className="flex items-center justify-between text-xs text-[#5E6961]">
                <span>Hadir Hari Ini</span>
                <Users className="w-4 h-4 text-[#A8B79F]" />
              </div>
              <p className="font-display text-2xl sm:text-3xl font-bold tabular-nums mt-2">
                {presentTodayCount}
                <span className="text-base font-normal text-[#5E6961]">/{state.profiles.length}</span>
              </p>
              <MetaLine items={[`${pendingCorrections.length} koreksi tertunda`]} />
            </SurfaceCard>

            <SurfaceCard className="p-4 sm:p-5">
              <div className="flex items-center justify-between text-xs text-[#5E6961]">
                <span>Menunggu Approval</span>
                <ClipboardCheck className="w-4 h-4 text-[#C47B52]" />
              </div>
              <p className="font-display text-2xl sm:text-3xl font-bold tabular-nums mt-2">
                {totalPendingApprovals}
              </p>
              <MetaLine items={[`${pendingProgress.length} progres`, `${pendingMRs.length} material`]} />
            </SurfaceCard>

            <SurfaceCard className="p-4 sm:p-5">
              <div className="flex items-center justify-between text-xs text-[#5E6961]">
                <span>Realisasi Anggaran</span>
                <Wallet className="w-4 h-4 text-[#202923]" />
              </div>
              <p className="font-display text-xl sm:text-2xl font-bold tabular-nums mt-2 truncate">
                {financialSummary.utilizationPercent}%
              </p>
              <MetaLine items={[formatCurrencyIDR(financialSummary.approvedAmount)]} />
            </SurfaceCard>
          </>
        )}

        {user.role === 'supervisor' && (
          <>
            <SurfaceCard className="p-4 sm:p-5">
              <span className="text-xs text-[#5E6961]">Proyek Ditugaskan</span>
              <p className="font-display text-2xl font-bold tabular-nums mt-2">{state.projects.length}</p>
              <MetaLine items={[`${activeProjects.length} aktif di lapangan`]} />
            </SurfaceCard>
            <SurfaceCard className="p-4 sm:p-5">
              <span className="text-xs text-[#5E6961]">Status Absensi</span>
              <p className="font-display text-lg font-bold mt-2">
                {myOpenAttendance ? 'Sudah Check-In' : 'Belum Check-In'}
              </p>
              <MetaLine items={[myOpenAttendance ? 'Sesi aktif berjalan' : 'Tap Absensi untuk masuk']} />
            </SurfaceCard>
            <SurfaceCard className="p-4 sm:p-5">
              <span className="text-xs text-[#5E6961]">Permintaan Material</span>
              <p className="font-display text-2xl font-bold tabular-nums mt-2">{pendingMRs.length}</p>
              <MetaLine items={['Menunggu proses PM / Logistik']} />
            </SurfaceCard>
            <SurfaceCard className="p-4 sm:p-5">
              <span className="text-xs text-[#5E6961]">Kendala Terbuka</span>
              <p className="font-display text-2xl font-bold tabular-nums mt-2">
                {state.issues.filter((i) => i.status === 'open').length}
              </p>
              <MetaLine items={['Perlu tindak lanjut']} />
            </SurfaceCard>
          </>
        )}

        {user.role === 'logistics' && (
          <>
            <SurfaceCard className="p-4 sm:p-5">
              <span className="text-xs text-[#5E6961]">Master Material</span>
              <p className="font-display text-2xl font-bold tabular-nums mt-2">{state.materialItems.length}</p>
              <MetaLine items={[`${state.stockLocations.length} lokasi gudang`]} />
            </SurfaceCard>
            <SurfaceCard className="p-4 sm:p-5">
              <span className="text-xs text-[#5E6961]">Stok Hampir Habis</span>
              <p className="font-display text-2xl font-bold tabular-nums text-[#C47B52] mt-2">
                {lowStockItems.length}
              </p>
              <MetaLine items={['Di bawah batas minimum']} />
            </SurfaceCard>
            <SurfaceCard className="p-4 sm:p-5">
              <span className="text-xs text-[#5E6961]">Siap Dikeluarkan</span>
              <p className="font-display text-2xl font-bold tabular-nums mt-2">
                {state.materialRequests.filter((m) => m.status === 'pm_approved').length}
              </p>
              <MetaLine items={['Sudah disetujui PM']} />
            </SurfaceCard>
            <SurfaceCard className="p-4 sm:p-5">
              <span className="text-xs text-[#5E6961]">Opname Menunggu</span>
              <p className="font-display text-2xl font-bold tabular-nums mt-2">{pendingOpnames.length}</p>
              <MetaLine items={['Sesi perhitungan fisik']} />
            </SurfaceCard>
          </>
        )}

        {user.role === 'finance' && (
          <>
            <SurfaceCard className="p-4 sm:p-5">
              <span className="text-xs text-[#5E6961]">Total RAB Terencana</span>
              <p className="font-display text-xl font-bold tabular-nums mt-2 truncate">
                {formatCurrencyIDR(financialSummary.budgetPlanned)}
              </p>
              <MetaLine items={[`${state.projects.length} proyek`]} />
            </SurfaceCard>
            <SurfaceCard className="p-4 sm:p-5">
              <span className="text-xs text-[#5E6961]">Pengeluaran Disetujui</span>
              <p className="font-display text-xl font-bold tabular-nums mt-2 truncate">
                {formatCurrencyIDR(financialSummary.approvedAmount)}
              </p>
              <MetaLine items={[`${financialSummary.utilizationPercent}% dari anggaran`]} />
            </SurfaceCard>
            <SurfaceCard className="p-4 sm:p-5">
              <span className="text-xs text-[#5E6961]">Sudah Dibayarkan</span>
              <p className="font-display text-xl font-bold tabular-nums mt-2 truncate">
                {formatCurrencyIDR(financialSummary.paidAmount)}
              </p>
              <MetaLine items={['Pembayaran terealisasi']} />
            </SurfaceCard>
            <SurfaceCard className="p-4 sm:p-5">
              <span className="text-xs text-[#5E6961]">Menunggu Approval</span>
              <p className="font-display text-2xl font-bold tabular-nums text-[#C47B52] mt-2">
                {pendingExpenses.length}
              </p>
              <MetaLine items={[formatCurrencyIDR(financialSummary.proposedAmount)]} />
            </SurfaceCard>
          </>
        )}

        {(user.role === 'worker' || user.role === 'designer') && (
          <>
            <SurfaceCard className="p-4 sm:p-5">
              <span className="text-xs text-[#5E6961]">Status Absensi</span>
              <p className="font-display text-lg font-bold mt-2">
                {myOpenAttendance ? 'Sedang Bekerja' : 'Belum Check-In'}
              </p>
              <MetaLine items={[todayStr]} />
            </SurfaceCard>
            <SurfaceCard className="p-4 sm:p-5">
              <span className="text-xs text-[#5E6961]">Tugas Aktif</span>
              <p className="font-display text-2xl font-bold tabular-nums mt-2">
                {state.tasks.filter((t) => t.status !== 'completed').length}
              </p>
              <MetaLine items={[`${state.tasks.filter((t) => t.status === 'completed').length} selesai`]} />
            </SurfaceCard>
            <SurfaceCard className="p-4 sm:p-5">
              <span className="text-xs text-[#5E6961]">Proyek Terkait</span>
              <p className="font-display text-2xl font-bold tabular-nums mt-2">{state.projects.length}</p>
              <MetaLine items={['Akses sesuai penugasan']} />
            </SurfaceCard>
            <SurfaceCard className="p-4 sm:p-5">
              <span className="text-xs text-[#5E6961]">Notifikasi Baru</span>
              <p className="font-display text-2xl font-bold tabular-nums mt-2">
                {state.notifications.filter((n) => !n.isRead).length}
              </p>
              <MetaLine items={['Update penugasan']} />
            </SurfaceCard>
          </>
        )}
      </div>

      {/* Horizontal Swipeable Project Cards on Mobile / Grid on Desktop */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base sm:text-lg font-bold text-[#202923]">
            Ringkasan Proyek Berjalan
          </h3>
          <button
            type="button"
            onClick={() => setActiveModule('projects')}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#202923] hover:underline cursor-pointer"
          >
            <span>Lihat Semua</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex lg:grid lg:grid-cols-3 gap-4 overflow-x-auto lg:overflow-visible snap-x snap-mandatory pb-2 lg:pb-0 -mx-4 px-4 lg:mx-0 lg:px-0">
          {state.projects.map((project) => {
            const projIssues = state.issues.filter(
              (i) => i.projectId === project.id && i.status === 'open',
            ).length;
            return (
              <SurfaceCard
                key={project.id}
                className="min-w-[84vw] sm:min-w-[320px] lg:min-w-0 snap-start p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-[#5E6961]">{project.code}</span>
                    <StatusText status={project.status} />
                  </div>
                  <h4 className="font-display text-base font-bold text-[#202923] leading-snug">
                    {project.name}
                  </h4>
                  <MetaLine items={[project.clientName, project.location]} />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#5E6961]">Progres Terukur</span>
                    <span className="font-mono font-semibold tabular-nums text-[#202923]">
                      {project.progressPercent}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#ECEFE7] overflow-hidden">
                    <div
                      className="h-full bg-[#202923] transition-all duration-300"
                      style={{ width: `${project.progressPercent}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-[#ECEFE7]">
                    <span className="text-xs text-[#5E6961]">
                      {projIssues > 0 ? `${projIssues} kendala aktif` : `Target ${project.endDate}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => openProject(project.id)}
                      className="text-xs font-semibold text-[#202923] hover:underline cursor-pointer"
                    >
                      Buka Detail
                    </button>
                  </div>
                </div>
              </SurfaceCard>
            );
          })}
        </div>
      </div>

      {/* Operational Split: Action Queue & Recent Progress / Low Stock */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <SurfaceCard className="lg:col-span-7 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[#202923]">
              Tugas &amp; Aktivitas Terbaru
            </h3>
            <button
              type="button"
              onClick={() => setActiveModule('tasks')}
              className="text-xs font-medium text-[#5E6961] hover:text-[#202923] cursor-pointer"
            >
              Semua Tugas
            </button>
          </div>
          <div className="divide-y divide-[#ECEFE7]">
            {state.tasks.slice(0, 4).map((task) => {
              const proj = state.projects.find((p) => p.id === task.projectId);
              const assignee = state.profiles.find((p) => p.id === task.assigneeId);
              return (
                <div key={task.id} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-medium text-[#202923] truncate">{task.title}</p>
                    <MetaLine
                      items={[proj?.name, assignee?.displayName ?? 'Belum ditugaskan', `Tenggat ${task.dueDate}`]}
                    />
                  </div>
                  <StatusText status={task.status} />
                </div>
              );
            })}
          </div>
        </SurfaceCard>

        <SurfaceCard className="lg:col-span-5 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[#202923]">
              Perhatian Operasional
            </h3>
            <TrendingUp className="w-4 h-4 text-[#5E6961]" />
          </div>

          <div className="divide-y divide-[#ECEFE7]">
            {lowStockItems.length > 0 && (
              <div className="py-3 first:pt-0 space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#8A4E2E]">
                  <Package className="w-4 h-4 shrink-0" />
                  <span>{lowStockItems.length} Material Di Bawah Stok Minimum</span>
                </div>
                <p className="text-xs text-[#556159]">
                  {lowStockItems.map((m) => m.name).join(', ')}
                </p>
              </div>
            )}

            {state.issues.filter((i) => i.status === 'open').length > 0 && (
              <div className="py-3 first:pt-0 space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#8E2622]">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    {state.issues.filter((i) => i.status === 'open').length} Kendala Lapangan Terbuka
                  </span>
                </div>
                <p className="text-xs text-[#556159]">
                  {state.issues.find((i) => i.status === 'open')?.title}
                </p>
              </div>
            )}

            {lowStockItems.length === 0 &&
              state.issues.filter((i) => i.status === 'open').length === 0 && (
                <div className="py-3 first:pt-0 text-xs text-[#556159] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#2C5E3B] shrink-0" />
                  <span>Operasional stabil tanpa peringatan mendesak.</span>
                </div>
              )}

            <div className="pt-4 flex flex-wrap gap-2">
              <SecondaryButton onClick={() => setActiveModule('progress')} className="text-xs">
                Lihat Laporan Foto
              </SecondaryButton>
              {user.role !== 'worker' && (
                <SecondaryButton onClick={() => setActiveModule('reports')} className="text-xs">
                  Ekspor Analitik
                </SecondaryButton>
              )}
            </div>
          </div>
        </SurfaceCard>
      </div>
    </div>
  );
}
