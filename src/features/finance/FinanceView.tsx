import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { hasPermission } from '../../domain/rbac';
import { computeProjectFinancialSummary, formatCurrencyIDR } from '../../domain/workflows';
import {
  ErrorBanner,
  MetaLine,
  ModalDialog,
  PrimaryButton,
  SecondaryButton,
  SectionHeader,
  StatusText,
  SurfaceCard,
} from '../../components/ui/Primitives';

export function FinanceView() {
  const { state, createExpense, updateExpenseStatus } = useWorkspace();
  const [showModal, setShowModal] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [form, setForm] = useState({
    projectId: state?.projects[0]?.id ?? 1,
    category: 'material' as 'material' | 'labor' | 'equipment' | 'kasbon' | 'vendor' | 'operational',
    description: '',
    vendorName: '',
    amountPlanned: 2500000,
  });

  if (!state) return null;
  const user = state.currentUser;
  const canApprove = hasPermission(user.role, 'finance', 'approve');
  const totalBudget = state.projects.reduce((sum, p) => sum + p.budgetPlanned, 0);
  const overall = computeProjectFinancialSummary(totalBudget, state.expenses);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    try {
      await createExpense(form);
      setForm((prev) => ({ ...prev, description: '', vendorName: '' }));
      setShowModal(false);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Gagal mengajukan pengeluaran.');
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Keuangan Proyek & Anggaran (RAB)"
        subtitle="Pemisahan jelas antara nilai RAB, pengajuan biaya, pengeluaran disetujui, dan realisasi pembayaran."
        action={
          <PrimaryButton onClick={() => setShowModal(true)}>
            <Plus className="w-4 h-4" />
            <span>Ajukan Pengeluaran / Kasbon</span>
          </PrimaryButton>
        }
      />

      {err && <ErrorBanner message={err} onDismiss={() => setErr(null)} />}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <SurfaceCard className="p-4 sm:p-5">
          <span className="text-xs text-[#5E6961]">Total RAB Proyek</span>
          <p className="font-display text-lg sm:text-xl font-bold font-mono tabular-nums mt-1.5">
            {formatCurrencyIDR(overall.budgetPlanned)}
          </p>
        </SurfaceCard>
        <SurfaceCard className="p-4 sm:p-5">
          <span className="text-xs text-[#5E6961]">Disetujui</span>
          <p className="font-display text-lg sm:text-xl font-bold font-mono tabular-nums mt-1.5">
            {formatCurrencyIDR(overall.approvedAmount)}
          </p>
        </SurfaceCard>
        <SurfaceCard className="p-4 sm:p-5">
          <span className="text-xs text-[#5E6961]">Sudah Dibayar</span>
          <p className="font-display text-lg sm:text-xl font-bold font-mono tabular-nums text-[#2C5E3B] mt-1.5">
            {formatCurrencyIDR(overall.paidAmount)}
          </p>
        </SurfaceCard>
        <SurfaceCard className="p-4 sm:p-5">
          <span className="text-xs text-[#5E6961]">Menunggu Approval</span>
          <p className="font-display text-lg sm:text-xl font-bold font-mono tabular-nums text-[#C47B52] mt-1.5">
            {formatCurrencyIDR(overall.proposedAmount)}
          </p>
        </SurfaceCard>
      </div>

      {/* Budget vs Actual per Project */}
      <SurfaceCard className="p-5 space-y-4">
        <h3 className="font-display text-base font-bold text-[#202923]">
          Anggaran vs Realisasi per Proyek
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-[#E2E5DC] text-xs text-[#5E6961]">
              <tr>
                <th className="py-2.5 pr-4">Proyek</th>
                <th className="py-2.5 px-3 text-right">RAB Terencana</th>
                <th className="py-2.5 px-3 text-right">Disetujui</th>
                <th className="py-2.5 px-3 text-right">Dibayar</th>
                <th className="py-2.5 pl-3 text-right">Sisa Anggaran</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEFE7]">
              {state.projects.map((proj) => {
                const projExps = state.expenses.filter((e) => e.projectId === proj.id);
                const sum = computeProjectFinancialSummary(proj.budgetPlanned, projExps);
                return (
                  <tr key={proj.id}>
                    <td className="py-3 pr-4 font-medium text-[#202923] whitespace-nowrap">
                      {proj.code} · {proj.name}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatCurrencyIDR(sum.budgetPlanned)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatCurrencyIDR(sum.approvedAmount)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-[#2C5E3B] whitespace-nowrap">
                      {formatCurrencyIDR(sum.paidAmount)}
                    </td>
                    <td className="py-3 pl-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatCurrencyIDR(sum.remainingBudget)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </SurfaceCard>

      {/* Expense Ledger */}
      <SurfaceCard className="divide-y divide-[#ECEFE7]">
        <div className="px-5 py-4">
          <h3 className="font-display text-base font-bold text-[#202923]">
            Daftar Pengeluaran, Kasbon &amp; Pembayaran Vendor
          </h3>
        </div>
        {state.expenses.map((exp) => {
          const proj = state.projects.find((p) => p.id === exp.projectId);
          return (
            <div
              key={exp.id}
              className="p-4 sm:px-5 flex flex-col md:flex-row md:items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-[#5E6961]">{exp.expenseNumber}</span>
                  <span className="text-sm font-semibold text-[#202923]">{exp.description}</span>
                </div>
                <MetaLine items={[proj?.name, exp.vendorName || 'Internal', exp.category]} />
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <span className="font-mono text-sm font-bold tabular-nums">
                  {formatCurrencyIDR(exp.amountPlanned)}
                </span>
                <StatusText status={exp.status} />
                {canApprove && exp.status === 'proposed' && (
                  <PrimaryButton
                    onClick={() => updateExpenseStatus(exp.id, 'approved', 'Disetujui Finance')}
                    className="text-xs min-h-[36px] px-3 py-1"
                  >
                    Setujui
                  </PrimaryButton>
                )}
                {canApprove && exp.status === 'approved' && (
                  <SecondaryButton
                    onClick={() => updateExpenseStatus(exp.id, 'paid', 'Pembayaran selesai')}
                    className="text-xs min-h-[36px] px-3 py-1"
                  >
                    Tandai Dibayar
                  </SecondaryButton>
                )}
              </div>
            </div>
          );
        })}
      </SurfaceCard>

      <ModalDialog open={showModal} title="Ajukan Pengeluaran / Kasbon" onClose={() => setShowModal(false)}>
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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Kategori</label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm({
                    ...form,
                    category: e.target.value as
                      | 'material'
                      | 'labor'
                      | 'equipment'
                      | 'kasbon'
                      | 'vendor'
                      | 'operational',
                  })
                }
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
              >
                <option value="material">Material</option>
                <option value="labor">Tenaga Kerja</option>
                <option value="kasbon">Kasbon</option>
                <option value="vendor">Vendor</option>
                <option value="equipment">Alat Kerja</option>
                <option value="operational">Operasional</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Nominal (IDR)</label>
              <input
                type="number"
                min={1000}
                required
                value={form.amountPlanned}
                onChange={(e) => setForm({ ...form, amountPlanned: Number(e.target.value) })}
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Deskripsi Kebutuhan</label>
            <input
              type="text"
              required
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Contoh: Pembelian perlengkapan safety & helm proyek"
              className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Vendor / Penerima</label>
            <input
              type="text"
              value={form.vendorName}
              onChange={(e) => setForm({ ...form, vendorName: e.target.value })}
              placeholder="Nama toko / mitra / penanggung jawab"
              className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
            />
          </div>
          <PrimaryButton type="submit" className="w-full justify-center">
            Ajukan Pengeluaran
          </PrimaryButton>
        </form>
      </ModalDialog>
    </div>
  );
}
