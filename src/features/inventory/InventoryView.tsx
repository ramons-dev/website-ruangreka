import React, { useState } from 'react';
import { ClipboardList, Package, Plus } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { hasPermission } from '../../domain/rbac';
import {
  computeOpnameVariance,
  computeStockBalances,
  getTotalStockForMaterial,
} from '../../domain/workflows';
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

export function InventoryView() {
  const {
    state,
    recordInventoryTransaction,
    createMaterialRequest,
    transitionMaterialRequest,
    createStockOpname,
    approveStockOpname,
  } = useWorkspace();

  const [tab, setTab] = useState<'stock' | 'requests' | 'opname' | 'ledger'>('stock');
  const [err, setErr] = useState<string | null>(null);

  const [showTxModal, setShowTxModal] = useState(false);
  const [txForm, setTxForm] = useState({
    materialId: state?.materialItems[0]?.id ?? 1,
    locationId: state?.stockLocations[0]?.id ?? 1,
    targetLocationId: state?.stockLocations[1]?.id ?? null,
    txType: 'IN' as 'IN' | 'OUT' | 'TRANSFER',
    quantity: 10,
    notes: '',
  });

  const [showMrModal, setShowMrModal] = useState(false);
  const [mrForm, setMrForm] = useState({
    projectId: state?.projects[0]?.id ?? 1,
    materialId: state?.materialItems[0]?.id ?? 1,
    quantity: 10,
    requiredDate: '2026-12-16',
    notes: '',
  });

  const [showOpnameModal, setShowOpnameModal] = useState(false);
  const [opnameLocationId, setOpnameLocationId] = useState<number>(
    state?.stockLocations[0]?.id ?? 1,
  );
  const [opnameCounts, setOpnameCounts] = useState<Record<number, number>>({});
  const [opnameNotes, setOpnameNotes] = useState('');

  if (!state) return null;
  const user = state.currentUser;
  const balances = computeStockBalances(state.inventoryTransactions);
  const canManageStock = hasPermission(user.role, 'inventory', 'manage');
  const canApproveOpname =
    user.role === 'owner' ||
    user.role === 'super_admin' ||
    user.role === 'manager' ||
    user.role === 'project_manager';

  const handleRecordTx = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    try {
      await recordInventoryTransaction(txForm);
      setShowTxModal(false);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Gagal mencatat transaksi stok.');
    }
  };

  const handleCreateMr = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    try {
      await createMaterialRequest(mrForm);
      setShowMrModal(false);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Gagal mengajukan permintaan material.');
    }
  };

  const openOpnameBuilder = (locId: number) => {
    setOpnameLocationId(locId);
    const initial: Record<number, number> = {};
    for (const mat of state.materialItems) {
      initial[mat.id] = balances.get(`${mat.id}:${locId}`) ?? 0;
    }
    setOpnameCounts(initial);
    setShowOpnameModal(true);
  };

  const handleCreateOpname = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    try {
      await createStockOpname({
        locationId: opnameLocationId,
        notes: opnameNotes,
        items: state.materialItems.map((m) => {
          const sys = balances.get(`${m.id}:${opnameLocationId}`) ?? 0;
          const phys = opnameCounts[m.id] ?? sys;
          return {
            materialId: m.id,
            systemQty: sys,
            physicalQty: phys,
            notes: sys !== phys ? `Selisih ${computeOpnameVariance(sys, phys)}` : 'Sesuai',
          };
        }),
      });
      setShowOpnameModal(false);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Gagal mengirim stock opname.');
    }
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Inventori & Permintaan Material"
        subtitle="Saldo stok dihitung otomatis dari ledger transaksi yang telah disetujui."
        action={
          <div className="flex flex-wrap gap-2">
            <SecondaryButton onClick={() => setShowMrModal(true)}>
              <Plus className="w-4 h-4" />
              <span>Minta Material</span>
            </SecondaryButton>
            {canManageStock && (
              <PrimaryButton onClick={() => setShowTxModal(true)}>
                <Package className="w-4 h-4" />
                <span>Transaksi Stok</span>
              </PrimaryButton>
            )}
          </div>
        }
      />

      {err && <ErrorBanner message={err} onDismiss={() => setErr(null)} />}

      <div className="flex items-center gap-1 p-1 rounded-lg bg-[#E9ECE4] w-fit overflow-x-auto max-w-full">
        {(
          [
            ['stock', 'Saldo Material'],
            ['requests', `Permintaan (${state.materialRequests.length})`],
            ['opname', `Stock Opname (${state.stockOpnameSessions.length})`],
            ['ledger', 'Riwayat Ledger'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer ${
              tab === key ? 'bg-white text-[#202923] shadow-xs' : 'text-[#556159]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'stock' && (
        <SurfaceCard className="overflow-hidden">
          <div className="divide-y divide-[#ECEFE7]">
            {state.materialItems.map((mat) => {
              const total = getTotalStockForMaterial(state.inventoryTransactions, mat.id);
              const isLow = total <= mat.minStock;
              return (
                <div
                  key={mat.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-[#5E6961]">{mat.sku}</span>
                      <span className="text-sm font-semibold text-[#202923]">{mat.name}</span>
                    </div>
                    <MetaLine
                      items={[
                        mat.category,
                        `Min. ${mat.minStock} ${mat.unit}`,
                        ...state.stockLocations.map(
                          (loc) => `${loc.name}: ${balances.get(`${mat.id}:${loc.id}`) ?? 0}`,
                        ),
                      ]}
                    />
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`font-mono text-base font-bold tabular-nums ${
                        isLow ? 'text-[#C47B52]' : 'text-[#202923]'
                      }`}
                    >
                      {total} {mat.unit}
                    </span>
                    <StatusText status={isLow ? 'revision_required' : 'active'} />
                  </div>
                </div>
              );
            })}
          </div>
        </SurfaceCard>
      )}

      {tab === 'requests' && (
        <SurfaceCard className="divide-y divide-[#ECEFE7]">
          {state.materialRequests.map((mr) => {
            const mat = state.materialItems.find((m) => m.id === mr.materialId);
            const proj = state.projects.find((p) => p.id === mr.projectId);
            const reqUser = state.profiles.find((p) => p.id === mr.requesterId);

            return (
              <div
                key={mr.id}
                className="p-4 sm:px-5 flex flex-col md:flex-row md:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-[#5E6961]">{mr.requestNumber}</span>
                    <span className="text-sm font-semibold text-[#202923]">
                      {mat?.name} ({mr.quantity} {mr.unit})
                    </span>
                  </div>
                  <MetaLine
                    items={[proj?.name, `Pemohon: ${reqUser?.displayName}`, `Butuh ${mr.requiredDate}`]}
                  />
                  {mr.notes && <p className="text-xs text-[#556159]">{mr.notes}</p>}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <StatusText status={mr.status} />
                  {mr.status === 'submitted' &&
                    ['project_manager', 'manager', 'owner', 'super_admin'].includes(user.role) && (
                      <PrimaryButton
                        onClick={() =>
                          transitionMaterialRequest(mr.id, 'pm_approved', 'Disetujui PM')
                        }
                        className="text-xs min-h-[36px] px-3 py-1"
                      >
                        Setujui PM
                      </PrimaryButton>
                    )}
                  {mr.status === 'pm_approved' &&
                    ['logistics', 'super_admin'].includes(user.role) && (
                      <PrimaryButton
                        onClick={() =>
                          transitionMaterialRequest(mr.id, 'issued', 'Dikirim dari Gudang Pusat')
                        }
                        className="text-xs min-h-[36px] px-3 py-1"
                      >
                        Keluarkan Material
                      </PrimaryButton>
                    )}
                  {mr.status === 'issued' &&
                    ['supervisor', 'project_manager', 'super_admin'].includes(user.role) && (
                      <PrimaryButton
                        onClick={() =>
                          transitionMaterialRequest(mr.id, 'received', 'Diterima di lokasi proyek')
                        }
                        className="text-xs min-h-[36px] px-3 py-1"
                      >
                        Konfirmasi Terima
                      </PrimaryButton>
                    )}
                </div>
              </div>
            );
          })}
        </SurfaceCard>
      )}

      {tab === 'opname' && (
        <div className="space-y-4">
          {canManageStock && (
            <div className="flex justify-end">
              <PrimaryButton onClick={() => openOpnameBuilder(state.stockLocations[0]?.id ?? 1)}>
                <ClipboardList className="w-4 h-4" />
                <span>Mulai Sesi Stock Opname</span>
              </PrimaryButton>
            </div>
          )}

          <div className="space-y-3">
            {state.stockOpnameSessions.map((session) => {
              const loc = state.stockLocations.find((l) => l.id === session.locationId);
              const actor = state.profiles.find((p) => p.id === session.conductedBy);
              return (
                <SurfaceCard key={session.id} className="p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-[#5E6961]">
                          {session.sessionCode}
                        </span>
                        <h4 className="font-display text-base font-bold text-[#202923]">
                          {loc?.name ?? 'Gudang'}
                        </h4>
                      </div>
                      <MetaLine items={[`Petugas: ${actor?.displayName}`, session.notes]} />
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusText status={session.status} />
                      {session.status === 'submitted' && canApproveOpname && (
                        <PrimaryButton
                          onClick={() => approveStockOpname(session.id)}
                          className="text-xs min-h-[36px] px-3 py-1"
                        >
                          Setujui Penyesuaian
                        </PrimaryButton>
                      )}
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="border-b border-[#E2E5DC] text-[#5E6961]">
                        <tr>
                          <th className="py-2 pr-3">Material</th>
                          <th className="py-2 px-3 text-right">Sistem</th>
                          <th className="py-2 px-3 text-right">Fisik</th>
                          <th className="py-2 pl-3 text-right">Selisih</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#ECEFE7]">
                        {session.items.map((item) => {
                          const mat = state.materialItems.find((m) => m.id === item.materialId);
                          return (
                            <tr key={item.id}>
                              <td className="py-2 pr-3 font-medium text-[#202923]">
                                {mat?.name ?? item.materialId}
                              </td>
                              <td className="py-2 px-3 text-right font-mono tabular-nums">
                                {item.systemQty}
                              </td>
                              <td className="py-2 px-3 text-right font-mono tabular-nums">
                                {item.physicalQty}
                              </td>
                              <td
                                className={`py-2 pl-3 text-right font-mono font-semibold tabular-nums ${
                                  item.varianceQty !== 0 ? 'text-[#C47B52]' : 'text-[#2C5E3B]'
                                }`}
                              >
                                {item.varianceQty > 0 ? `+${item.varianceQty}` : item.varianceQty}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </SurfaceCard>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'ledger' && (
        <SurfaceCard className="divide-y divide-[#ECEFE7]">
          {state.inventoryTransactions.map((tx) => {
            const mat = state.materialItems.find((m) => m.id === tx.materialId);
            const loc = state.stockLocations.find((l) => l.id === tx.locationId);
            return (
              <div key={tx.id} className="p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-[#202923]">
                    <span className="font-mono text-xs mr-2">{tx.txType}</span>
                    {mat?.name}
                  </p>
                  <MetaLine items={[loc?.name, tx.notes, tx.createdAt.slice(0, 10)]} />
                </div>
                <span className="font-mono text-sm font-semibold tabular-nums">
                  {tx.txType === 'OUT' ? `-${tx.quantity}` : tx.quantity} {mat?.unit}
                </span>
              </div>
            );
          })}
        </SurfaceCard>
      )}

      {/* Modal Transaksi Stok */}
      <ModalDialog open={showTxModal} title="Catat Transaksi Ledger Stok" onClose={() => setShowTxModal(false)}>
        <form onSubmit={handleRecordTx} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Jenis Transaksi</label>
              <select
                value={txForm.txType}
                onChange={(e) =>
                  setTxForm({ ...txForm, txType: e.target.value as 'IN' | 'OUT' | 'TRANSFER' })
                }
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
              >
                <option value="IN">Barang Masuk (IN)</option>
                <option value="OUT">Barang Keluar (OUT)</option>
                <option value="TRANSFER">Transfer Antar Gudang</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Jumlah</label>
              <input
                type="number"
                min={1}
                required
                value={txForm.quantity}
                onChange={(e) => setTxForm({ ...txForm, quantity: Number(e.target.value) })}
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Material</label>
            <select
              value={txForm.materialId}
              onChange={(e) => setTxForm({ ...txForm, materialId: Number(e.target.value) })}
              className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
            >
              {state.materialItems.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.sku} — {m.name} ({m.unit})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Lokasi Sumber</label>
            <select
              value={txForm.locationId}
              onChange={(e) => setTxForm({ ...txForm, locationId: Number(e.target.value) })}
              className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
            >
              {state.stockLocations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
          {txForm.txType === 'TRANSFER' && (
            <div>
              <label className="block text-xs font-medium mb-1">Lokasi Tujuan</label>
              <select
                value={txForm.targetLocationId ?? ''}
                onChange={(e) =>
                  setTxForm({ ...txForm, targetLocationId: Number(e.target.value) })
                }
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
              >
                {state.stockLocations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="block text-xs font-medium mb-1">Catatan</label>
            <input
              type="text"
              value={txForm.notes}
              onChange={(e) => setTxForm({ ...txForm, notes: e.target.value })}
              placeholder="Nomor surat jalan / PO / penggunaan"
              className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
            />
          </div>
          <PrimaryButton type="submit" className="w-full justify-center">
            Simpan ke Ledger
          </PrimaryButton>
        </form>
      </ModalDialog>

      {/* Modal Permintaan Material */}
      <ModalDialog open={showMrModal} title="Buat Permintaan Material" onClose={() => setShowMrModal(false)}>
        <form onSubmit={handleCreateMr} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Proyek</label>
            <select
              value={mrForm.projectId}
              onChange={(e) => setMrForm({ ...mrForm, projectId: Number(e.target.value) })}
              className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
            >
              {state.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1">Material</label>
              <select
                value={mrForm.materialId}
                onChange={(e) => setMrForm({ ...mrForm, materialId: Number(e.target.value) })}
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
              >
                {state.materialItems.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.unit})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Jumlah</label>
              <input
                type="number"
                min={1}
                required
                value={mrForm.quantity}
                onChange={(e) => setMrForm({ ...mrForm, quantity: Number(e.target.value) })}
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Tanggal Dibutuhkan</label>
            <input
              type="date"
              required
              value={mrForm.requiredDate}
              onChange={(e) => setMrForm({ ...mrForm, requiredDate: e.target.value })}
              className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Keterangan Penggunaan</label>
            <textarea
              rows={2}
              value={mrForm.notes}
              onChange={(e) => setMrForm({ ...mrForm, notes: e.target.value })}
              className="w-full p-3 rounded-lg border border-[#D4D9CD] text-sm"
            />
          </div>
          <PrimaryButton type="submit" className="w-full justify-center">
            Ajukan Permintaan
          </PrimaryButton>
        </form>
      </ModalDialog>

      {/* Modal Stock Opname */}
      <ModalDialog open={showOpnameModal} title="Input Perhitungan Stock Opname" onClose={() => setShowOpnameModal(false)}>
        <form onSubmit={handleCreateOpname} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Lokasi Gudang</label>
            <select
              value={opnameLocationId}
              onChange={(e) => openOpnameBuilder(Number(e.target.value))}
              className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
            >
              {state.stockLocations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2 max-h-64 overflow-y-auto divide-y divide-[#ECEFE7]">
            {state.materialItems.map((mat) => {
              const sys = balances.get(`${mat.id}:${opnameLocationId}`) ?? 0;
              const phys = opnameCounts[mat.id] ?? sys;
              const variance = computeOpnameVariance(sys, phys);
              return (
                <div key={mat.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#202923] truncate">{mat.name}</p>
                    <p className="text-[11px] text-[#5E6961] font-mono">
                      Sistem: {sys} {mat.unit} · Selisih: {variance > 0 ? `+${variance}` : variance}
                    </p>
                  </div>
                  <input
                    type="number"
                    min={0}
                    aria-label={`Jumlah fisik ${mat.name}`}
                    value={phys}
                    onChange={(e) =>
                      setOpnameCounts({ ...opnameCounts, [mat.id]: Number(e.target.value) })
                    }
                    className="w-20 min-h-[40px] px-2 rounded-lg border border-[#D4D9CD] text-sm font-mono text-right"
                  />
                </div>
              );
            })}
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Catatan Sesi Opname</label>
            <input
              type="text"
              value={opnameNotes}
              onChange={(e) => setOpnameNotes(e.target.value)}
              placeholder="Contoh: Opname berkala akhir pekan"
              className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
            />
          </div>

          <PrimaryButton type="submit" className="w-full justify-center">
            Kirim Hasil Opname untuk Review
          </PrimaryButton>
        </form>
      </ModalDialog>
    </div>
  );
}
