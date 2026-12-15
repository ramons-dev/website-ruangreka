import { Building2, Check, Compass, ShieldCheck } from 'lucide-react';
import { HERO_IMAGE_PATH } from '../../services/seedData';
import { useWorkspace } from '../../context/WorkspaceContext';
import { ErrorBanner, PrimaryButton, SafeImage, SecondaryButton } from '../ui/Primitives';

export function LoginView() {
  const { loginWithGoogle, enterPreviewMode, error, clearError } = useWorkspace();

  return (
    <div className="min-h-screen bg-[#F4F5F1] text-[#202923] grid grid-cols-1 lg:grid-cols-12 items-stretch">
      <div className="lg:col-span-6 flex flex-col justify-between p-6 sm:p-10 lg:p-14">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#202923] text-white flex items-center justify-center">
              <Building2 className="w-4 h-4" />
            </div>
            <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap">
              RUANG REKA
            </span>
          </div>
          <span className="text-xs text-[#5E6961]">Workspace Operasional</span>
        </div>

        <div className="max-w-md w-full mx-auto my-10 lg:my-0 space-y-6">
          <div className="space-y-3">
            <p className="text-xs font-medium text-[#C47B52] tracking-wide">
              One Workspace. Every Progress.
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#202923] leading-tight">
              Kendali penuh tim kantor dan lapangan dalam satu sistem.
            </h1>
            <p className="text-sm sm:text-base text-[#556159] leading-relaxed">
              Satukan proyek konstruksi, absensi tim lapangan, kartu stok material, laporan progres foto, dan persetujuan anggaran secara teraudit.
            </p>
          </div>

          {error && <ErrorBanner message={error} onDismiss={clearError} />}

          <div className="bg-white border border-[#E2E5DC] rounded-xl p-5 sm:p-6 space-y-4">
            <PrimaryButton onClick={loginWithGoogle} className="w-full justify-center">
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81z"
                />
              </svg>
              <span>Continue with Google</span>
            </PrimaryButton>

            <div className="flex items-center gap-3 text-xs text-[#5E6961]">
              <div className="h-px flex-1 bg-[#E2E5DC]" />
              <span>atau lihat demo interaktif</span>
              <div className="h-px flex-1 bg-[#E2E5DC]" />
            </div>

            <SecondaryButton
              onClick={() => enterPreviewMode('owner')}
              className="w-full justify-center"
            >
              <Compass className="w-4 h-4" />
              <span>Masuk Mode Preview (Data Contoh)</span>
            </SecondaryButton>

            <div className="pt-2 space-y-2 border-t border-[#ECEFE7] text-xs text-[#5E6961]">
              <div className="flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-[#2C5E3B] shrink-0 mt-0.5" />
                <span>
                  Mendukung Google Account perusahaan maupun personal berbasis undangan admin (RBAC).
                </span>
              </div>
              <div className="flex items-start gap-2">
                <Check className="w-4 h-4 text-[#2C5E3B] shrink-0 mt-0.5" />
                <span>
                  Antarmuka mobile-first siap dipakai Pengawas, Logistik, dan Tukang di lokasi proyek.
                </span>
              </div>
            </div>
          </div>
        </div>

        <p className="text-xs text-[#5E6961]">
          RUANG REKA · Sistem Manajemen Proyek &amp; Operasional Perusahaan
        </p>
      </div>

      <div className="lg:col-span-6 relative min-h-[280px] lg:min-h-screen bg-[#202923] overflow-hidden">
        <SafeImage
          src={HERO_IMAGE_PATH}
          alt="Proyek Arsitektur dan Konstruksi Ruang Reka"
          className="w-full h-full object-cover opacity-90"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#202923]/85 via-[#202923]/25 to-transparent" />
        <div className="absolute bottom-6 left-6 right-6 sm:bottom-10 sm:left-10 sm:right-10 text-white">
          <p className="text-xs text-[#A8B79F] mb-1">Arsitektur · Konstruksi · Interior</p>
          <p className="font-display text-lg sm:text-xl font-semibold max-w-lg">
            Setiap absensi, transaksi material, progres foto, dan persetujuan tercatat dalam satu jejak audit yang akurat.
          </p>
        </div>
      </div>
    </div>
  );
}
