import React, { useState } from 'react';
import {
  Bell,
  Download,
  FolderOpen,
  History,
  Plus,
  UserPlus,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { canManageUsers, ROLE_DESCRIPTIONS, ROLE_LABELS } from '../../domain/rbac';
import { USER_ROLES } from '../../domain/validators';
import {
  computeProjectFinancialSummary,
  computeStockBalances,
  formatCurrencyIDR,
} from '../../domain/workflows';
import type { UserRole } from '../../domain/types';
import {
  EmptyState,
  ErrorBanner,
  MetaLine,
  ModalDialog,
  PrimaryButton,
  SafeImage,
  SecondaryButton,
  SectionHeader,
  StatusText,
  SurfaceCard,
} from '../../components/ui/Primitives';

export function DocumentsView() {
  const { state, addDocument } = useWorkspace();
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    projectId: state?.projects[0]?.id ?? 1,
    title: '',
    docType: 'drawing' as 'drawing' | 'floorplan' | 'contract' | 'rab' | 'invoice' | 'technical',
    version: 'v1.0',
    fileUrl: '/src/assets/images/ruang_reka_arch_hero_1797054225073.jpg',
    notes: '',
  });

  if (!state) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await addDocument(form);
    setForm((prev) => ({ ...prev, title: '', notes: '' }));
    setShowModal(false);
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Manajemen Dokumen & Gambar Kerja"
        subtitle="Arsip versi gambar kerja, denah, kontrak, RAB, dan dokumen teknis per proyek."
        action={
          <PrimaryButton onClick={() => setShowModal(true)}>
            <Plus className="w-4 h-4" />
            <span>Unggah Dokumen</span>
          </PrimaryButton>
        }
      />

      {state.documents.length === 0 ? (
        <EmptyState
          title="Belum Ada Dokumen"
          description="Unggah gambar kerja, denah, atau RAB untuk proyek aktif."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {state.documents.map((doc) => {
            const proj = state.projects.find((p) => p.id === doc.projectId);
            return (
              <SurfaceCard key={doc.id} className="overflow-hidden flex flex-col">
                <SafeImage src={doc.fileUrl} alt={doc.title} className="w-full h-40 object-cover" />
                <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between text-xs text-[#5E6961]">
                      <span className="uppercase tracking-wide">{doc.docType}</span>
                      <span className="font-mono font-semibold text-[#202923]">{doc.version}</span>
                    </div>
                    <h4 className="font-display text-sm font-bold text-[#202923] mt-1">
                      {doc.title}
                    </h4>
                    <MetaLine items={[proj?.name, `${doc.fileSizeKb} KB`]} />
                  </div>
                  {doc.notes && <p className="text-xs text-[#556159]">{doc.notes}</p>}
                </div>
              </SurfaceCard>
            );
          })}
        </div>
      )}

      <ModalDialog open={showModal} title="Unggah Dokumen Proyek" onClose={() => setShowModal(false)}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Proyek</label>
            <select
              value={form.projectId}
              onChange={(e) => setForm({ ...form, projectId: Number(e.target.value) })}
              className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
            >
              {state.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Judul Dokumen</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Kategori</label>
              <select
                value={form.docType}
                onChange={(e) =>
                  setForm({
                    ...form,
                    docType: e.target.value as
                      | 'drawing'
                      | 'floorplan'
                      | 'contract'
                      | 'rab'
                      | 'invoice'
                      | 'technical',
                  })
                }
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
              >
                <option value="drawing">Gambar Kerja</option>
                <option value="floorplan">Denah</option>
                <option value="contract">Kontrak</option>
                <option value="rab">RAB</option>
                <option value="invoice">Invoice</option>
                <option value="technical">Teknis</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Versi</label>
              <input
                type="text"
                required
                value={form.version}
                onChange={(e) => setForm({ ...form, version: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm font-mono"
              />
            </div>
          </div>
          <PrimaryButton type="submit" className="w-full justify-center">
            <FolderOpen className="w-4 h-4" />
            <span>Simpan Dokumen</span>
          </PrimaryButton>
        </form>
      </ModalDialog>
    </div>
  );
}

export function IssuesView() {
  const { state, createIssue, updateIssueStatus } = useWorkspace();
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    projectId: state?.projects[0]?.id ?? 1,
    title: '',
    category: 'technical' as 'technical' | 'material' | 'safety' | 'schedule' | 'weather',
    priority: 'high' as 'low' | 'medium' | 'high' | 'critical',
    description: '',
  });

  if (!state) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await createIssue(form);
    setForm((prev) => ({ ...prev, title: '', description: '' }));
    setShowModal(false);
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Pelacakan Kendala Lapangan"
        subtitle="Catat hambatan teknis, material, K3, atau jadwal agar segera ditindaklanjuti."
        action={
          <PrimaryButton onClick={() => setShowModal(true)}>
            <Plus className="w-4 h-4" />
            <span>Laporkan Kendala</span>
          </PrimaryButton>
        }
      />

      {state.issues.length === 0 ? (
        <EmptyState
          title="Tidak Ada Kendala Tercatat"
          description="Seluruh proyek berjalan lancar tanpa kendala terbuka."
        />
      ) : (
        <SurfaceCard className="divide-y divide-[#ECEFE7]">
          {state.issues.map((issue) => {
            const proj = state.projects.find((p) => p.id === issue.projectId);
            const reporter = state.profiles.find((p) => p.id === issue.reportedBy);
            return (
              <div
                key={issue.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono uppercase text-[#C47B52]">
                      {issue.priority}
                    </span>
                    <h4 className="font-display text-sm sm:text-base font-bold text-[#202923]">
                      {issue.title}
                    </h4>
                  </div>
                  <MetaLine items={[proj?.name, issue.category, `Pelapor: ${reporter?.displayName}`]} />
                  <p className="text-xs text-[#556159]">{issue.description}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <StatusText status={issue.status} />
                  {issue.status !== 'resolved' && (
                    <SecondaryButton
                      onClick={() =>
                        updateIssueStatus(issue.id, 'resolved', 'Diselesaikan oleh tim terkait.')
                      }
                      className="text-xs min-h-[36px] px-3 py-1"
                    >
                      Tandai Selesai
                    </SecondaryButton>
                  )}
                </div>
              </div>
            );
          })}
        </SurfaceCard>
      )}

      <ModalDialog open={showModal} title="Laporkan Kendala Proyek" onClose={() => setShowModal(false)}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Proyek</label>
            <select
              value={form.projectId}
              onChange={(e) => setForm({ ...form, projectId: Number(e.target.value) })}
              className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
            >
              {state.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Judul Kendala</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Kategori</label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm({
                    ...form,
                    category: e.target.value as
                      | 'technical'
                      | 'material'
                      | 'safety'
                      | 'schedule'
                      | 'weather',
                  })
                }
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
              >
                <option value="technical">Teknis</option>
                <option value="material">Material</option>
                <option value="safety">K3 / Safety</option>
                <option value="schedule">Jadwal</option>
                <option value="weather">Cuaca</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Prioritas</label>
              <select
                value={form.priority}
                onChange={(e) =>
                  setForm({
                    ...form,
                    priority: e.target.value as 'low' | 'medium' | 'high' | 'critical',
                  })
                }
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Detail Kendala</label>
            <textarea
              required
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full p-3 rounded-lg border border-[#D4D9CD] text-sm"
            />
          </div>
          <PrimaryButton type="submit" className="w-full justify-center">
            Kirim Laporan Kendala
          </PrimaryButton>
        </form>
      </ModalDialog>
    </div>
  );
}

export function TeamView() {
  const { state, inviteUser, updateUserRole } = useWorkspace();
  const [showInvite, setShowInvite] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [inviteForm, setInviteForm] = useState({
    email: '',
    role: 'supervisor' as UserRole,
    departmentId: state?.departments[0]?.id ?? null,
  });

  if (!state) return null;
  const user = state.currentUser;
  const canManage = canManageUsers(user.role);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    try {
      await inviteUser(inviteForm);
      setInviteForm((prev) => ({ ...prev, email: '' }));
      setShowInvite(false);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Gagal mengirim undangan.');
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Karyawan, Undangan & Hak Akses (RBAC)"
        subtitle="Kelola tim internal dan tetapkan peran serta izin akses berbasis undangan Google Account."
        action={
          canManage ? (
            <PrimaryButton onClick={() => setShowInvite(true)}>
              <UserPlus className="w-4 h-4" />
              <span>Undang Anggota</span>
            </PrimaryButton>
          ) : undefined
        }
      />

      {err && <ErrorBanner message={err} onDismiss={() => setErr(null)} />}

      <SurfaceCard className="divide-y divide-[#ECEFE7]">
        {state.profiles.map((member) => (
          <div
            key={member.id}
            className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-[#202923]">{member.displayName}</span>
                <StatusText status={member.status} />
              </div>
              <MetaLine
                items={[member.email, member.departmentName ?? 'Operasional', member.phone || '-']}
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {canManage && member.id !== user.id ? (
                <select
                  aria-label={`Ubah role ${member.displayName}`}
                  value={member.role}
                  onChange={(e) => updateUserRole(member.id, e.target.value as UserRole)}
                  className="h-9 px-2.5 rounded-lg border border-[#D4D9CD] bg-[#F4F5F1] text-xs font-medium"
                >
                  {USER_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="text-xs font-medium text-[#556159]">{ROLE_LABELS[member.role]}</span>
              )}
            </div>
          </div>
        ))}
      </SurfaceCard>

      {state.invitations.length > 0 && (
        <SurfaceCard className="p-5 space-y-3">
          <h3 className="font-display text-base font-bold text-[#202923]">
            Daftar Undangan Tertunda
          </h3>
          <div className="divide-y divide-[#ECEFE7]">
            {state.invitations.map((inv) => (
              <div key={inv.id} className="py-2.5 flex items-center justify-between text-sm">
                <div>
                  <p className="font-medium text-[#202923]">{inv.email}</p>
                  <MetaLine items={[ROLE_LABELS[inv.role], inv.createdAt.slice(0, 10)]} />
                </div>
                <StatusText status={inv.status} />
              </div>
            ))}
          </div>
        </SurfaceCard>
      )}

      <ModalDialog open={showInvite} title="Undang Anggota ke Workspace" onClose={() => setShowInvite(false)}>
        <form onSubmit={handleInvite} className="space-y-4">
          <p className="text-xs text-[#556159]">
            Akun Google apa pun (termasuk domain perusahaan non-Gmail) yang diundang akan otomatis diarahkan ke proses onboarding sesuai peran di bawah.
          </p>
          <div>
            <label className="block text-xs font-medium mb-1">Email Google Account</label>
            <input
              type="email"
              required
              value={inviteForm.email}
              onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
              placeholder="nama@perusahaan.co.id"
              className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Tetapkan Peran (Role)</label>
            <select
              value={inviteForm.role}
              onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value as UserRole })}
              className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
            >
              {USER_ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Departemen</label>
            <select
              value={inviteForm.departmentId ?? ''}
              onChange={(e) =>
                setInviteForm({
                  ...inviteForm,
                  departmentId: e.target.value ? Number(e.target.value) : null,
                })
              }
              className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
            >
              {state.departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <PrimaryButton type="submit" className="w-full justify-center">
            Simpan Undangan
          </PrimaryButton>
        </form>
      </ModalDialog>
    </div>
  );
}

export function ReportsView() {
  const { state } = useWorkspace();
  if (!state) return null;

  const balances = computeStockBalances(state.inventoryTransactions);
  const totalBudget = state.projects.reduce((s, p) => s + p.budgetPlanned, 0);
  const finSummary = computeProjectFinancialSummary(totalBudget, state.expenses);

  const exportCsv = () => {
    const rows = [
      ['Kode Proyek', 'Nama Proyek', 'Status', 'Progres (%)', 'RAB (IDR)'],
      ...state.projects.map((p) => [
        p.code,
        `"${p.name}"`,
        p.status,
        String(p.progressPercent),
        String(p.budgetPlanned),
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ruang-reka-laporan-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Laporan & Analitik Operasional"
        subtitle="Rekap tervalidasi untuk absensi, progres proyek, pergerakan inventori, dan realisasi biaya."
        action={
          <PrimaryButton onClick={exportCsv}>
            <Download className="w-4 h-4" />
            <span>Ekspor CSV Proyek</span>
          </PrimaryButton>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <SurfaceCard className="p-5 space-y-3">
          <h3 className="font-display text-base font-bold text-[#202923]">Ringkasan Absensi</h3>
          <div className="grid grid-cols-3 gap-3 text-center pt-1">
            <div className="p-3 rounded-lg bg-[#F4F5F1]">
              <p className="font-mono text-xl font-bold tabular-nums">
                {state.attendanceRecords.filter((a) => a.status === 'present').length}
              </p>
              <p className="text-xs text-[#5E6961]">Tepat Waktu</p>
            </div>
            <div className="p-3 rounded-lg bg-[#F4F5F1]">
              <p className="font-mono text-xl font-bold tabular-nums text-[#C47B52]">
                {state.attendanceRecords.filter((a) => a.status === 'late').length}
              </p>
              <p className="text-xs text-[#5E6961]">Terlambat</p>
            </div>
            <div className="p-3 rounded-lg bg-[#F4F5F1]">
              <p className="font-mono text-xl font-bold tabular-nums">
                {state.attendanceCorrections.length}
              </p>
              <p className="text-xs text-[#5E6961]">Koreksi</p>
            </div>
          </div>
        </SurfaceCard>

        <SurfaceCard className="p-5 space-y-3">
          <h3 className="font-display text-base font-bold text-[#202923]">Ringkasan Keuangan</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-[#5E6961]">Anggaran RAB Total</span>
              <span className="font-mono font-semibold tabular-nums">
                {formatCurrencyIDR(finSummary.budgetPlanned)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#5E6961]">Pengeluaran Disetujui</span>
              <span className="font-mono font-semibold tabular-nums">
                {formatCurrencyIDR(finSummary.approvedAmount)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#5E6961]">Sisa Anggaran</span>
              <span className="font-mono font-semibold tabular-nums text-[#2C5E3B]">
                {formatCurrencyIDR(finSummary.remainingBudget)}
              </span>
            </div>
          </div>
        </SurfaceCard>
      </div>

      <SurfaceCard className="p-5 space-y-3">
        <h3 className="font-display text-base font-bold text-[#202923]">
          Rekap Saldo Inventori per Gudang
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="border-b border-[#E2E5DC] text-[#5E6961]">
              <tr>
                <th className="py-2 pr-3">Material</th>
                {state.stockLocations.map((l) => (
                  <th key={l.id} className="py-2 px-3 text-right">
                    {l.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEFE7]">
              {state.materialItems.map((m) => (
                <tr key={m.id}>
                  <td className="py-2.5 pr-3 font-medium text-[#202923]">{m.name}</td>
                  {state.stockLocations.map((l) => (
                    <td key={l.id} className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {balances.get(`${m.id}:${l.id}`) ?? 0} {m.unit}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SurfaceCard>
    </div>
  );
}

export function NotificationsView() {
  const { state, markAllNotificationsRead, setActiveModule } = useWorkspace();
  if (!state) return null;

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Pusat Notifikasi"
        subtitle="Pemberitahuan tugas, tenggat waktu, approval, dan peringatan stok minimum."
        action={
          state.notifications.some((n) => !n.isRead) ? (
            <SecondaryButton onClick={markAllNotificationsRead}>
              <Bell className="w-4 h-4" />
              <span>Tandai Semua Dibaca</span>
            </SecondaryButton>
          ) : undefined
        }
      />

      {state.notifications.length === 0 ? (
        <EmptyState
          title="Tidak Ada Notifikasi"
          description="Semua pemberitahuan operasional akan muncul di halaman ini."
        />
      ) : (
        <SurfaceCard className="divide-y divide-[#ECEFE7]">
          {state.notifications.map((n) => (
            <div
              key={n.id}
              className={`p-4 sm:p-5 flex items-start justify-between gap-4 ${
                n.isRead ? 'opacity-75' : 'bg-[#FAFBF8]'
              }`}
            >
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#202923]">{n.title}</p>
                <p className="text-xs text-[#556159]">{n.message}</p>
                <MetaLine items={[n.createdAt.slice(0, 16).replace('T', ' '), n.isRead ? 'Dibaca' : 'Baru']} />
              </div>
              <SecondaryButton
                onClick={() => setActiveModule((n.actionPath as any) || 'dashboard')}
                className="text-xs min-h-[36px] px-3 py-1 shrink-0"
              >
                Buka
              </SecondaryButton>
            </div>
          ))}
        </SurfaceCard>
      )}
    </div>
  );
}

export function AuditLogsView() {
  const { state } = useWorkspace();
  if (!state) return null;

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Jejak Audit Sistem (Audit Logs)"
        subtitle="Catatan tidak terhapus untuk perubahan role, persetujuan, penyesuaian stok, dan transaksi finansial."
      />

      <SurfaceCard className="divide-y divide-[#ECEFE7]">
        {state.auditLogs.length === 0 ? (
          <div className="p-6 text-center text-sm text-[#5E6961]">Belum ada log audit.</div>
        ) : (
          state.auditLogs.map((log) => (
            <div key={log.id} className="p-4 flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <History className="w-3.5 h-3.5 text-[#5E6961]" />
                  <span className="font-mono text-xs font-semibold text-[#202923]">
                    {log.action}
                  </span>
                </div>
                <p className="text-sm text-[#202923]">{log.summary}</p>
                <MetaLine
                  items={[
                    log.actorName ?? 'Sistem',
                    `${log.entityType} #${log.entityId}`,
                    log.createdAt.slice(0, 16).replace('T', ' '),
                  ]}
                />
              </div>
            </div>
          ))
        )}
      </SurfaceCard>
    </div>
  );
}

export function ProfileView() {
  const { state, logout, mode } = useWorkspace();
  if (!state) return null;
  const user = state.currentUser;

  return (
    <div className="space-y-5 max-w-2xl">
      <SectionHeader
        title="Profil & Peran Workspace"
        subtitle="Informasi akun terverifikasi serta kewenangan akses Anda di Ruang Reka."
      />

      <SurfaceCard className="p-6 space-y-5">
        <div className="flex items-center gap-4">
          <SafeImage
            src={user.avatarUrl}
            alt={user.displayName}
            className="w-16 h-16 rounded-full object-cover bg-[#ECEFE8]"
          />
          <div>
            <h3 className="font-display text-lg font-bold text-[#202923]">{user.displayName}</h3>
            <p className="text-sm text-[#556159]">{user.email}</p>
            <MetaLine
              items={[
                ROLE_LABELS[user.role],
                user.departmentName ?? 'Operasional',
                mode === 'preview' ? 'Mode Preview' : 'Google OAuth Terverifikasi',
              ]}
            />
          </div>
        </div>

        <div className="p-4 rounded-lg bg-[#F4F5F1] border border-[#E2E5DC] space-y-1">
          <p className="text-xs font-semibold text-[#202923]">Cakupan Kewenangan Peran</p>
          <p className="text-xs text-[#556159]">{ROLE_DESCRIPTIONS[user.role]}</p>
        </div>

        <div className="grid grid-cols-2 gap-4 text-sm pt-2 border-t border-[#ECEFE7]">
          <div>
            <span className="text-xs text-[#5E6961] block">Username</span>
            <span className="font-mono font-medium">{user.username || '-'}</span>
          </div>
          <div>
            <span className="text-xs text-[#5E6961] block">Telepon</span>
            <span className="font-mono font-medium">{user.phone || '-'}</span>
          </div>
        </div>

        <div className="pt-2">
          <SecondaryButton onClick={logout}>Keluar dari Ruang Reka</SecondaryButton>
        </div>
      </SurfaceCard>
    </div>
  );
}
