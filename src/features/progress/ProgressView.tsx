import React, { useState } from 'react';
import { Camera, Plus } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { hasPermission } from '../../domain/rbac';
import { PROGRESS_STRUCTURE_IMAGE } from '../../services/seedData';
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

async function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxWidth = 960;
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas tidak tersedia'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.onerror = () => reject(new Error('Gagal membaca file gambar'));
      img.src = reader.result as string;
    };
    reader.onerror = () => reject(new Error('Gagal membaca berkas'));
    reader.readAsDataURL(file);
  });
}

export function ProgressView() {
  const { state, submitProgressReport, reviewProgressReport } = useWorkspace();
  const [showModal, setShowModal] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [form, setForm] = useState({
    projectId: state?.projects[0]?.id ?? 1,
    taskId: null as number | null,
    reportDate: new Date().toISOString().slice(0, 10),
    progressPercent: 70,
    workerCount: 12,
    weatherCondition: 'Cerah',
    workSummary: '',
    materialUsageNote: '',
    obstacles: '',
    photoUrls: [PROGRESS_STRUCTURE_IMAGE] as string[],
  });

  if (!state) return null;
  const user = state.currentUser;
  const canCreate = hasPermission(user.role, 'progress', 'create');
  const canReview = hasPermission(user.role, 'progress', 'approve');

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErr('Hanya berkas foto (JPG/PNG/WebP) yang diizinkan.');
      return;
    }
    try {
      const dataUrl = await compressImageFile(file);
      setForm((prev) => ({
        ...prev,
        photoUrls: [dataUrl, ...prev.photoUrls].slice(0, 4),
      }));
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Gagal memproses foto.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    try {
      await submitProgressReport(form);
      setForm((prev) => ({ ...prev, workSummary: '', materialUsageNote: '', obstacles: '' }));
      setShowModal(false);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Gagal mengirim laporan.');
    }
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Monitoring Progres Harian"
        subtitle="Dokumentasi foto lapangan, tenaga kerja, pemakaian material, dan persetujuan pengawas."
        action={
          canCreate && state.projects.length > 0 ? (
            <PrimaryButton onClick={() => setShowModal(true)}>
              <Plus className="w-4 h-4" />
              <span>Buat Laporan Harian</span>
            </PrimaryButton>
          ) : undefined
        }
      />

      {err && <ErrorBanner message={err} onDismiss={() => setErr(null)} />}

      {state.progressReports.length === 0 ? (
        <EmptyState
          title="Belum Ada Laporan Progres"
          description="Laporan harian dari pengawas lapangan akan tampil beserta dokumentasi foto di sini."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {state.progressReports.map((rep) => {
            const proj = state.projects.find((p) => p.id === rep.projectId);
            const author = state.profiles.find((p) => p.id === rep.authorId);

            return (
              <SurfaceCard key={rep.id} className="p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-base font-bold text-[#202923]">
                        {proj?.name ?? 'Proyek'}
                      </h3>
                      <MetaLine
                        items={[
                          rep.reportDate,
                          `Pelapor: ${author?.displayName ?? 'Pengawas'}`,
                          `${rep.workerCount} pekerja`,
                          rep.weatherCondition,
                        ]}
                      />
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-mono text-lg font-bold tabular-nums text-[#202923] block">
                        {rep.progressPercent}%
                      </span>
                      <StatusText status={rep.status} />
                    </div>
                  </div>

                  <p className="text-sm text-[#202923] leading-relaxed">{rep.workSummary}</p>

                  {(rep.materialUsageNote || rep.obstacles) && (
                    <div className="p-3 rounded-lg bg-[#F4F5F1] text-xs text-[#556159] space-y-1">
                      {rep.materialUsageNote && (
                        <p>
                          <strong className="text-[#202923]">Material:</strong>{' '}
                          {rep.materialUsageNote}
                        </p>
                      )}
                      {rep.obstacles && (
                        <p>
                          <strong className="text-[#202923]">Kendala:</strong> {rep.obstacles}
                        </p>
                      )}
                    </div>
                  )}

                  {rep.photoUrls.length > 0 && (
                    <div className="grid grid-cols-2 gap-2">
                      {rep.photoUrls.slice(0, 2).map((url, idx) => (
                        <SafeImage
                          key={idx}
                          src={url}
                          alt={`Foto progres ${rep.reportDate} #${idx + 1}`}
                          className="w-full h-36 object-cover rounded-lg"
                        />
                      ))}
                    </div>
                  )}

                  {rep.reviewNote && (
                    <p className="text-xs text-[#4E6B82]">
                      Catatan Peninjau: {rep.reviewNote}
                    </p>
                  )}
                </div>

                {rep.status === 'submitted' && canReview && (
                  <div className="flex items-center gap-2 pt-3 border-t border-[#ECEFE7]">
                    <PrimaryButton
                      onClick={() =>
                        reviewProgressReport(rep.id, 'approved', 'Laporan progres disetujui.')
                      }
                      className="flex-1 justify-center text-xs min-h-[40px]"
                    >
                      Setujui Laporan
                    </PrimaryButton>
                    <SecondaryButton
                      onClick={() =>
                        reviewProgressReport(
                          rep.id,
                          'revision_required',
                          'Mohon lengkapi detail volume pekerjaan.',
                        )
                      }
                      className="flex-1 justify-center text-xs min-h-[40px]"
                    >
                      Minta Revisi
                    </SecondaryButton>
                  </div>
                )}
              </SurfaceCard>
            );
          })}
        </div>
      )}

      <ModalDialog open={showModal} title="Kirim Laporan Progres Harian" onClose={() => setShowModal(false)}>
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
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Tanggal</label>
              <input
                type="date"
                required
                value={form.reportDate}
                onChange={(e) => setForm({ ...form, reportDate: e.target.value })}
                className="w-full min-h-[44px] px-2.5 rounded-lg border border-[#D4D9CD] text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Progres (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                required
                value={form.progressPercent}
                onChange={(e) => setForm({ ...form, progressPercent: Number(e.target.value) })}
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Tenaga Kerja</label>
              <input
                type="number"
                min={0}
                required
                value={form.workerCount}
                onChange={(e) => setForm({ ...form, workerCount: Number(e.target.value) })}
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Ringkasan Pekerjaan Hari Ini</label>
            <textarea
              required
              rows={3}
              value={form.workSummary}
              onChange={(e) => setForm({ ...form, workSummary: e.target.value })}
              placeholder="Jelaskan progres pekerjaan yang diselesaikan hari ini..."
              className="w-full p-3 rounded-lg border border-[#D4D9CD] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Pemakaian Material (Opsional)</label>
            <input
              type="text"
              value={form.materialUsageNote}
              onChange={(e) => setForm({ ...form, materialUsageNote: e.target.value })}
              placeholder="Contoh: Semen 10 sak, Besi D12 18 batang"
              className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Foto Dokumentasi (Kamera / Galeri)</label>
            <label className="flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-lg border border-dashed border-[#B6BEB0] bg-[#F4F5F1] text-xs font-medium text-[#202923] cursor-pointer">
              <Camera className="w-4 h-4" />
              <span>Ambil / Pilih Foto Lapangan</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handlePhotoUpload}
                className="sr-only"
              />
            </label>
            {form.photoUrls.length > 0 && (
              <div className="flex gap-2 mt-2">
                {form.photoUrls.map((url, idx) => (
                  <SafeImage
                    key={idx}
                    src={url}
                    alt={`Preview ${idx + 1}`}
                    className="w-16 h-16 rounded-lg object-cover border border-[#E2E5DC]"
                  />
                ))}
              </div>
            )}
          </div>
          <PrimaryButton type="submit" className="w-full justify-center">
            Kirim Laporan Progres
          </PrimaryButton>
        </form>
      </ModalDialog>
    </div>
  );
}
