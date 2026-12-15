import React, { useState } from 'react';
import { Clock, MapPin, QrCode } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { computeWorkDurationMinutes } from '../../domain/workflows';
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

export function AttendanceView() {
  const {
    state,
    checkInAttendance,
    checkOutAttendance,
    submitAttendanceCorrection,
  } = useWorkspace();

  const [selectedProjectId, setSelectedProjectId] = useState<number>(
    state?.projects[0]?.id ?? 1,
  );
  const [method, setMethod] = useState<'gps' | 'qr' | 'manual'>('gps');
  const [notes, setNotes] = useState('');
  const [gpsStatus, setGpsStatus] = useState<string>('Lokasi direkam hanya saat aksi absensi.');
  const [loadingGps, setLoadingGps] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const [correctionTargetId, setCorrectionTargetId] = useState<number | null>(null);
  const [corrForm, setCorrForm] = useState({
    requestedCheckIn: '08:00',
    requestedCheckOut: '17:00',
    reason: '',
  });

  if (!state) return null;
  const user = state.currentUser;
  const todayStr = new Date().toISOString().slice(0, 10);
  const myActiveSession = state.attendanceRecords.find(
    (r) => r.profileId === user.id && r.workDate === todayStr && !r.checkOutAt,
  );

  const captureCoords = (): Promise<{ lat: string; lng: string }> =>
    new Promise((resolve) => {
      if (!navigator.geolocation) {
        setGpsStatus('Perangkat tidak mendukung GPS. Menggunakan catatan lokasi proyek.');
        resolve({ lat: '', lng: '' });
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = pos.coords.latitude.toFixed(5);
          const lng = pos.coords.longitude.toFixed(5);
          setGpsStatus(`Koordinat tercatat: ${lat}, ${lng}`);
          resolve({ lat, lng });
        },
        () => {
          setGpsStatus(
            'Izin lokasi browser ditolak atau tidak tersedia. Absensi dicatat tanpa koordinat GPS.',
          );
          resolve({ lat: '', lng: '' });
        },
        { timeout: 4000 },
      );
    });

  const handleCheckIn = async () => {
    setErr(null);
    setLoadingGps(true);
    try {
      const coords = method === 'gps' ? await captureCoords() : { lat: '', lng: '' };
      await checkInAttendance({
        projectId: selectedProjectId,
        method,
        lat: coords.lat,
        lng: coords.lng,
        notes,
      });
      setNotes('');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Gagal check-in.');
    } finally {
      setLoadingGps(false);
    }
  };

  const handleCheckOut = async () => {
    if (!myActiveSession) return;
    setErr(null);
    setLoadingGps(true);
    try {
      const coords = await captureCoords();
      await checkOutAttendance(myActiveSession.id, coords.lat, coords.lng);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Gagal check-out.');
    } finally {
      setLoadingGps(false);
    }
  };

  const handleSubmitCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctionTargetId) return;
    setErr(null);
    try {
      await submitAttendanceCorrection({
        attendanceId: correctionTargetId,
        ...corrForm,
      });
      setCorrectionTargetId(null);
      setCorrForm({ requestedCheckIn: '08:00', requestedCheckOut: '17:00', reason: '' });
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Gagal mengirim koreksi.');
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Absensi Lapangan & Kantor"
        subtitle="Pencatatan kehadiran berbasis proyek dengan snapshot koordinat saat check-in/check-out."
      />

      {err && <ErrorBanner message={err} onDismiss={() => setErr(null)} />}

      {/* Check-In / Check-Out Action Card */}
      <SurfaceCard className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#ECEFE7]">
          <div>
            <p className="text-xs text-[#5E6961]">Status Kehadiran Hari Ini ({todayStr})</p>
            <h3 className="font-display text-lg font-bold text-[#202923] mt-0.5">
              {myActiveSession
                ? `Aktif sejak ${new Date(myActiveSession.checkInAt).toLocaleTimeString('id-ID', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}`
                : 'Belum Check-In'}
            </h3>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F4F5F1] self-start">
            <button
              type="button"
              onClick={() => setMethod('gps')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                method === 'gps' ? 'bg-white text-[#202923] shadow-xs' : 'text-[#556159]'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>GPS Snapshot</span>
            </button>
            <button
              type="button"
              onClick={() => setMethod('qr')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                method === 'qr' ? 'bg-white text-[#202923] shadow-xs' : 'text-[#556159]'
              }`}
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>QR Lokasi</span>
            </button>
          </div>
        </div>

        {!myActiveSession ? (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-4">
              <label htmlFor="att-project" className="block text-xs font-medium text-[#202923] mb-1">
                Lokasi Proyek
              </label>
              <select
                id="att-project"
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(Number(e.target.value))}
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] bg-white text-sm"
              >
                {state.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-5">
              <label htmlFor="att-notes" className="block text-xs font-medium text-[#202923] mb-1">
                Catatan Shift / Pekerjaan (Opsional)
              </label>
              <input
                id="att-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contoh: Pemasangan bekisting lantai 2"
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] bg-white text-sm"
              />
            </div>
            <div className="md:col-span-3">
              <PrimaryButton
                onClick={handleCheckIn}
                disabled={loadingGps || state.projects.length === 0}
                className="w-full justify-center"
              >
                <Clock className="w-4 h-4" />
                <span>{loadingGps ? 'Mencatat...' : 'Check-In Masuk'}</span>
              </PrimaryButton>
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <MetaLine
              items={[
                state.projects.find((p) => p.id === myActiveSession.projectId)?.name,
                `Metode: ${myActiveSession.method.toUpperCase()}`,
                myActiveSession.checkInLat
                  ? `GPS ${myActiveSession.checkInLat}, ${myActiveSession.checkInLng}`
                  : 'Tanpa koordinat GPS',
              ]}
            />
            <PrimaryButton onClick={handleCheckOut} disabled={loadingGps}>
              <Clock className="w-4 h-4" />
              <span>{loadingGps ? 'Memproses...' : 'Check-Out Keluar'}</span>
            </PrimaryButton>
          </div>
        )}

        <p className="text-xs text-[#5E6961]">{gpsStatus}</p>
      </SurfaceCard>

      {/* Attendance History */}
      <SurfaceCard className="overflow-hidden">
        <div className="px-5 py-4 border-b border-[#ECEFE7] flex items-center justify-between">
          <h3 className="font-display text-base font-bold text-[#202923]">Riwayat Kehadiran</h3>
          <span className="text-xs text-[#5E6961] font-mono tabular-nums">
            {state.attendanceRecords.length} catatan
          </span>
        </div>

        <div className="divide-y divide-[#ECEFE7]">
          {state.attendanceRecords.map((rec) => {
            const person = state.profiles.find((p) => p.id === rec.profileId);
            const proj = state.projects.find((p) => p.id === rec.projectId);
            const mins = computeWorkDurationMinutes(rec.checkInAt, rec.checkOutAt);
            const hrs = Math.floor(mins / 60);
            const remMins = mins % 60;

            return (
              <div
                key={rec.id}
                className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[#202923]">
                      {person?.displayName ?? 'Karyawan'}
                    </span>
                    <StatusText status={rec.status} />
                  </div>
                  <MetaLine
                    items={[
                      rec.workDate,
                      proj?.name,
                      `Masuk ${new Date(rec.checkInAt).toLocaleTimeString('id-ID', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}`,
                      rec.checkOutAt
                        ? `Keluar ${new Date(rec.checkOutAt).toLocaleTimeString('id-ID', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })} (${hrs}j ${remMins}m)`
                        : 'Masih di lokasi',
                    ]}
                  />
                </div>
                {rec.profileId === user.id && (
                  <SecondaryButton
                    onClick={() => setCorrectionTargetId(rec.id)}
                    className="text-xs self-start sm:self-center"
                  >
                    Ajukan Koreksi
                  </SecondaryButton>
                )}
              </div>
            );
          })}
        </div>
      </SurfaceCard>

      <ModalDialog
        open={correctionTargetId !== null}
        title="Ajukan Koreksi Absensi"
        onClose={() => setCorrectionTargetId(null)}
      >
        <form onSubmit={handleSubmitCorrection} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Jam Masuk Seharusnya</label>
              <input
                type="time"
                required
                value={corrForm.requestedCheckIn}
                onChange={(e) => setCorrForm({ ...corrForm, requestedCheckIn: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Jam Keluar Seharusnya</label>
              <input
                type="time"
                value={corrForm.requestedCheckOut}
                onChange={(e) => setCorrForm({ ...corrForm, requestedCheckOut: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Alasan Koreksi</label>
            <textarea
              required
              rows={3}
              value={corrForm.reason}
              onChange={(e) => setCorrForm({ ...corrForm, reason: e.target.value })}
              placeholder="Jelaskan kendala absensi di lapangan..."
              className="w-full p-3 rounded-lg border border-[#D4D9CD] text-sm"
            />
          </div>
          <PrimaryButton type="submit" className="w-full justify-center">
            Kirim Pengajuan Koreksi
          </PrimaryButton>
        </form>
      </ModalDialog>
    </div>
  );
}
