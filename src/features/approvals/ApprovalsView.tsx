import { useState } from 'react';
import { Check, ClipboardCheck, X } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { formatCurrencyIDR } from '../../domain/workflows';
import {
  EmptyState,
  ErrorBanner,
  MetaLine,
  PrimaryButton,
  SecondaryButton,
  SectionHeader,
  StatusText,
  SurfaceCard,
} from '../../components/ui/Primitives';

export function ApprovalsView() {
  const {
    state,
    transitionMaterialRequest,
    reviewProgressReport,
    updateExpenseStatus,
    approveStockOpname,
    reviewAttendanceCorrection,
  } = useWorkspace();

  const [filter, setFilter] = useState<
    'all' | 'material' | 'progress' | 'finance' | 'opname' | 'attendance'
  >('all');
  const [err, setErr] = useState<string | null>(null);

  if (!state) return null;
  const user = state.currentUser;

  const pendingMRs = state.materialRequests.filter(
    (m) => m.status === 'submitted' || m.status === 'pm_approved',
  );
  const pendingProgress = state.progressReports.filter((r) => r.status === 'submitted');
  const pendingExpenses = state.expenses.filter((e) => e.status === 'proposed');
  const pendingOpnames = state.stockOpnameSessions.filter((s) => s.status === 'submitted');
  const pendingCorrections = state.attendanceCorrections.filter((c) => c.status === 'pending');

  const totalCount =
    pendingMRs.length +
    pendingProgress.length +
    pendingExpenses.length +
    pendingOpnames.length +
    pendingCorrections.length;

  const runAction = async (fn: () => Promise<void>) => {
    setErr(null);
    try {
      await fn();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Gagal memproses persetujuan.');
    }
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Pusat Persetujuan Operasional"
        subtitle="Seluruh permintaan material, laporan progres, pengeluaran, stock opname, dan koreksi absensi dalam satu antrean teraudit."
      />

      {err && <ErrorBanner message={err} onDismiss={() => setErr(null)} />}

      <div className="flex items-center gap-1 p-1 rounded-lg bg-[#E9ECE4] w-fit overflow-x-auto max-w-full">
        {(
          [
            ['all', `Semua (${totalCount})`],
            ['material', `Material (${pendingMRs.length})`],
            ['progress', `Progres (${pendingProgress.length})`],
            ['finance', `Keuangan (${pendingExpenses.length})`],
            ['opname', `Opname (${pendingOpnames.length})`],
            ['attendance', `Absensi (${pendingCorrections.length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer ${
              filter === key ? 'bg-white text-[#202923] shadow-xs' : 'text-[#556159]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {totalCount === 0 ? (
        <EmptyState
          title="Semua Persetujuan Selesai"
          description="Tidak ada pengajuan yang menunggu keputusan Anda saat ini."
        />
      ) : (
        <div className="space-y-3">
          {(filter === 'all' || filter === 'material') &&
            pendingMRs.map((mr) => {
              const mat = state.materialItems.find((m) => m.id === mr.materialId);
              const proj = state.projects.find((p) => p.id === mr.projectId);
              const requester = state.profiles.find((p) => p.id === mr.requesterId);
              const canPM =
                mr.status === 'submitted' &&
                ['project_manager', 'manager', 'owner', 'super_admin'].includes(user.role);
              const canIssue =
                mr.status === 'pm_approved' &&
                ['logistics', 'super_admin'].includes(user.role);

              return (
                <SurfaceCard
                  key={`mr-${mr.id}`}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-[#5E6961]">{mr.requestNumber}</span>
                      <StatusText status={mr.status} />
                    </div>
                    <h4 className="font-display text-sm sm:text-base font-bold text-[#202923]">
                      Permintaan Material: {mat?.name} ({mr.quantity} {mr.unit})
                    </h4>
                    <MetaLine
                      items={[
                        proj?.name,
                        `Pemohon: ${requester?.displayName}`,
                        `Butuh ${mr.requiredDate}`,
                      ]}
                    />
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {canPM && (
                      <>
                        <PrimaryButton
                          onClick={() =>
                            runAction(() =>
                              transitionMaterialRequest(mr.id, 'pm_approved', 'Disetujui dari Pusat Approval'),
                            )
                          }
                          className="text-xs min-h-[40px]"
                        >
                          <Check className="w-4 h-4" />
                          <span>Setujui PM</span>
                        </PrimaryButton>
                        <SecondaryButton
                          onClick={() =>
                            runAction(() =>
                              transitionMaterialRequest(mr.id, 'rejected', 'Ditolak oleh PM'),
                            )
                          }
                          className="text-xs min-h-[40px]"
                        >
                          <X className="w-4 h-4" />
                          <span>Tolak</span>
                        </SecondaryButton>
                      </>
                    )}
                    {canIssue && (
                      <PrimaryButton
                        onClick={() =>
                          runAction(() =>
                            transitionMaterialRequest(mr.id, 'issued', 'Dikirim dari Gudang Pusat'),
                          )
                        }
                        className="text-xs min-h-[40px]"
                      >
                        <ClipboardCheck className="w-4 h-4" />
                        <span>Keluarkan Stok</span>
                      </PrimaryButton>
                    )}
                  </div>
                </SurfaceCard>
              );
            })}

          {(filter === 'all' || filter === 'progress') &&
            pendingProgress.map((rep) => {
              const proj = state.projects.find((p) => p.id === rep.projectId);
              const author = state.profiles.find((p) => p.id === rep.authorId);
              return (
                <SurfaceCard
                  key={`prg-${rep.id}`}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-[#5E6961]">PROGRES HARIAN</span>
                      <StatusText status={rep.status} />
                    </div>
                    <h4 className="font-display text-sm sm:text-base font-bold text-[#202923]">
                      {proj?.name} — Progres {rep.progressPercent}%
                    </h4>
                    <MetaLine items={[rep.reportDate, `Pelapor: ${author?.displayName}`]} />
                    <p className="text-xs text-[#556159]">{rep.workSummary}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <PrimaryButton
                      onClick={() =>
                        runAction(() =>
                          reviewProgressReport(rep.id, 'approved', 'Laporan harian disetujui.'),
                        )
                      }
                      className="text-xs min-h-[40px]"
                    >
                      <Check className="w-4 h-4" />
                      <span>Setujui</span>
                    </PrimaryButton>
                    <SecondaryButton
                      onClick={() =>
                        runAction(() =>
                          reviewProgressReport(
                            rep.id,
                            'revision_required',
                            'Perlu melengkapi foto/volume pekerjaan.',
                          ),
                        )
                      }
                      className="text-xs min-h-[40px]"
                    >
                      Revisi
                    </SecondaryButton>
                  </div>
                </SurfaceCard>
              );
            })}

          {(filter === 'all' || filter === 'finance') &&
            pendingExpenses.map((exp) => {
              const proj = state.projects.find((p) => p.id === exp.projectId);
              return (
                <SurfaceCard
                  key={`exp-${exp.id}`}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-[#5E6961]">{exp.expenseNumber}</span>
                      <StatusText status={exp.status} />
                    </div>
                    <h4 className="font-display text-sm sm:text-base font-bold text-[#202923]">
                      {exp.description} —{' '}
                      <span className="font-mono tabular-nums">
                        {formatCurrencyIDR(exp.amountPlanned)}
                      </span>
                    </h4>
                    <MetaLine items={[proj?.name, exp.vendorName, exp.category]} />
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <PrimaryButton
                      onClick={() =>
                        runAction(() =>
                          updateExpenseStatus(exp.id, 'approved', 'Disetujui untuk pembayaran'),
                        )
                      }
                      className="text-xs min-h-[40px]"
                    >
                      Setujui Biaya
                    </PrimaryButton>
                    <SecondaryButton
                      onClick={() =>
                        runAction(() =>
                          updateExpenseStatus(exp.id, 'rejected', 'Pengajuan ditolak'),
                        )
                      }
                      className="text-xs min-h-[40px]"
                    >
                      Tolak
                    </SecondaryButton>
                  </div>
                </SurfaceCard>
              );
            })}

          {(filter === 'all' || filter === 'opname') &&
            pendingOpnames.map((opn) => {
              const loc = state.stockLocations.find((l) => l.id === opn.locationId);
              return (
                <SurfaceCard
                  key={`opn-${opn.id}`}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-[#5E6961]">{opn.sessionCode}</span>
                      <StatusText status={opn.status} />
                    </div>
                    <h4 className="font-display text-sm sm:text-base font-bold text-[#202923]">
                      Penyesuaian Stock Opname: {loc?.name}
                    </h4>
                    <MetaLine
                      items={[
                        `${opn.items.length} item diperiksa`,
                        opn.notes || 'Penyesuaian selisih stok fisik',
                      ]}
                    />
                  </div>
                  <PrimaryButton
                    onClick={() => runAction(() => approveStockOpname(opn.id))}
                    className="text-xs min-h-[40px] shrink-0"
                  >
                    Setujui Adjustment
                  </PrimaryButton>
                </SurfaceCard>
              );
            })}

          {(filter === 'all' || filter === 'attendance') &&
            pendingCorrections.map((corr) => {
              const emp = state.profiles.find((p) => p.id === corr.profileId);
              return (
                <SurfaceCard
                  key={`corr-${corr.id}`}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-[#5E6961]">KOREKSI ABSENSI</span>
                      <StatusText status={corr.status} />
                    </div>
                    <h4 className="font-display text-sm sm:text-base font-bold text-[#202923]">
                      {emp?.displayName} ({corr.requestedCheckIn} – {corr.requestedCheckOut})
                    </h4>
                    <p className="text-xs text-[#556159]">{corr.reason}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <PrimaryButton
                      onClick={() =>
                        runAction(() =>
                          reviewAttendanceCorrection(corr.id, 'approved', 'Koreksi jam kerja disetujui.'),
                        )
                      }
                      className="text-xs min-h-[40px]"
                    >
                      Setujui
                    </PrimaryButton>
                    <SecondaryButton
                      onClick={() =>
                        runAction(() =>
                          reviewAttendanceCorrection(corr.id, 'rejected', 'Tidak sesuai jadwal lapangan.'),
                        )
                      }
                      className="text-xs min-h-[40px]"
                    >
                      Tolak
                    </SecondaryButton>
                  </div>
                </SurfaceCard>
              );
            })}
        </div>
      )}
    </div>
  );
}
