import { ShieldAlert } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { PrimaryButton, SecondaryButton, SurfaceCard } from '../ui/Primitives';

export function AccessDeniedView() {
  const { accessDeniedMessage, firebaseUser, logout, enterPreviewMode } = useWorkspace();

  return (
    <div className="min-h-screen bg-[#F4F5F1] flex items-center justify-center p-4">
      <SurfaceCard className="max-w-md w-full p-6 sm:p-8 text-center space-y-4">
        <div className="mx-auto w-12 h-12 rounded-full bg-[#FDF3F2] text-[#8E2622] flex items-center justify-center">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h1 className="font-display text-xl font-bold text-[#202923]">
          Akses Workspace Terbatas
        </h1>
        <p className="text-sm text-[#556159]">
          {accessDeniedMessage ??
            'Akun Google Anda belum terdaftar dalam daftar undangan internal Ruang Reka.'}
        </p>
        {firebaseUser?.email && (
          <p className="text-xs font-mono text-[#5E6961] bg-[#F4F5F1] py-2 px-3 rounded-lg">
            {firebaseUser.email}
          </p>
        )}
        <div className="flex flex-col gap-2 pt-2">
          <PrimaryButton onClick={logout} className="w-full justify-center">
            Ganti Akun Google
          </PrimaryButton>
          <SecondaryButton
            onClick={() => enterPreviewMode('owner')}
            className="w-full justify-center"
          >
            Buka Mode Preview (Data Contoh)
          </SecondaryButton>
        </div>
      </SurfaceCard>
    </div>
  );
}
