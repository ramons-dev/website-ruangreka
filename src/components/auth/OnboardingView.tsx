import React, { useState } from 'react';
import { Building2, CheckCircle2 } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from '../../domain/rbac';
import { ErrorBanner, PrimaryButton, SurfaceCard } from '../ui/Primitives';

export function OnboardingView() {
  const { state, completeOnboarding } = useWorkspace();
  const user = state?.currentUser;
  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [username, setUsername] = useState(user?.username ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!user) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (displayName.trim().length < 2 || username.trim().length < 3 || phone.trim().length < 8) {
      setErr('Pastikan nama tampilan, username, dan nomor telepon diisi dengan lengkap.');
      return;
    }
    setSubmitting(true);
    try {
      await completeOnboarding({
        displayName: displayName.trim(),
        username: username.trim(),
        phone: phone.trim(),
      });
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Gagal menyelesaikan onboarding.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F5F1] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-lg space-y-5">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#202923] text-white flex items-center justify-center">
            <Building2 className="w-4 h-4" />
          </div>
          <span className="font-display text-lg font-bold text-[#202923]">RUANG REKA</span>
        </div>

        <SurfaceCard className="p-6 sm:p-8 space-y-5">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#202923]">
              Selamat Datang di Ruang Reka
            </h1>
            <p className="text-sm text-[#556159] mt-1">
              Lengkapi identitas profil Anda sebelum masuk ke workspace operasional.
            </p>
          </div>

          <div className="p-4 rounded-lg bg-[#F4F5F1] border border-[#E2E5DC] space-y-1">
            <div className="flex items-center justify-between text-xs text-[#5E6961]">
              <span>Peran yang ditetapkan Admin</span>
              <span className="font-medium text-[#202923]">{user.email}</span>
            </div>
            <p className="font-display text-base font-semibold text-[#202923]">
              {ROLE_LABELS[user.role]}
            </p>
            <p className="text-xs text-[#556159]">{ROLE_DESCRIPTIONS[user.role]}</p>
          </div>

          {err && <ErrorBanner message={err} onDismiss={() => setErr(null)} />}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="onb-name" className="block text-sm font-medium text-[#202923] mb-1">
                Nama Tampilan
              </label>
              <input
                id="onb-name"
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Contoh: Budi Santoso"
                className="w-full min-h-[44px] px-3.5 rounded-lg border border-[#D4D9CD] bg-white text-sm focus:outline-none focus:border-[#202923]"
              />
            </div>

            <div>
              <label htmlFor="onb-username" className="block text-sm font-medium text-[#202923] mb-1">
                Username
              </label>
              <input
                id="onb-username"
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="budi.santoso"
                className="w-full min-h-[44px] px-3.5 rounded-lg border border-[#D4D9CD] bg-white text-sm focus:outline-none focus:border-[#202923]"
              />
            </div>

            <div>
              <label htmlFor="onb-phone" className="block text-sm font-medium text-[#202923] mb-1">
                Nomor Telepon / WhatsApp Aktif
              </label>
              <input
                id="onb-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+62 812-3456-7890"
                className="w-full min-h-[44px] px-3.5 rounded-lg border border-[#D4D9CD] bg-white text-sm focus:outline-none focus:border-[#202923]"
              />
            </div>

            <PrimaryButton type="submit" disabled={submitting} className="w-full justify-center">
              <CheckCircle2 className="w-4 h-4" />
              <span>{submitting ? 'Menyimpan...' : 'Masuk ke Dashboard'}</span>
            </PrimaryButton>
          </form>
        </SurfaceCard>
      </div>
    </div>
  );
}
