import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Clock, Image as ImageIcon, X } from 'lucide-react';

export function SurfaceCard({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`bg-white border border-[#E2E5DC] rounded-xl ${className}`}>
      {children}
    </div>
  );
}

export function SectionHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#202923]">{title}</h2>
        {subtitle && <p className="text-sm text-[#556159] mt-0.5">{subtitle}</p>}
      </div>
      {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
    </div>
  );
}

export function MetaLine({ items }: { items: (string | number | null | undefined)[] }) {
  const clean = items.filter((i) => i !== null && i !== undefined && i !== '');
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5E6961]">
      {clean.map((item, idx) => (
        <React.Fragment key={idx}>
          {idx > 0 && <span aria-hidden="true">·</span>}
          <span>{item}</span>
        </React.Fragment>
      ))}
    </div>
  );
}

const STATUS_MAP: Record<
  string,
  { label: string; colorClass: string; dotClass: string }
> = {
  active: { label: 'Aktif', colorClass: 'text-[#2C5E3B]', dotClass: 'bg-[#2C5E3B]' },
  planning: { label: 'Perencanaan', colorClass: 'text-[#4E6B82]', dotClass: 'bg-[#8FA8BB]' },
  on_hold: { label: 'Ditunda', colorClass: 'text-[#A0562F]', dotClass: 'bg-[#C47B52]' },
  completed: { label: 'Selesai', colorClass: 'text-[#2C5E3B]', dotClass: 'bg-[#2C5E3B]' },
  todo: { label: 'To Do', colorClass: 'text-[#5E6961]', dotClass: 'bg-[#9CA69F]' },
  in_progress: { label: 'Dikerjakan', colorClass: 'text-[#4E6B82]', dotClass: 'bg-[#8FA8BB]' },
  review: { label: 'Tinjauan', colorClass: 'text-[#A0562F]', dotClass: 'bg-[#C47B52]' },
  blocked: { label: 'Terhambat', colorClass: 'text-[#9F2D2D]', dotClass: 'bg-[#C63D3D]' },
  submitted: { label: 'Menunggu Review', colorClass: 'text-[#A0562F]', dotClass: 'bg-[#C47B52]' },
  pending: { label: 'Menunggu', colorClass: 'text-[#A0562F]', dotClass: 'bg-[#C47B52]' },
  draft: { label: 'Draft', colorClass: 'text-[#5E6961]', dotClass: 'bg-[#9CA69F]' },
  pm_approved: { label: 'Disetujui PM', colorClass: 'text-[#4E6B82]', dotClass: 'bg-[#8FA8BB]' },
  logistics_verified: { label: 'Terverifikasi Logistik', colorClass: 'text-[#4E6B82]', dotClass: 'bg-[#8FA8BB]' },
  issued: { label: 'Dikirim', colorClass: 'text-[#2C5E3B]', dotClass: 'bg-[#A8B79F]' },
  received: { label: 'Diterima', colorClass: 'text-[#2C5E3B]', dotClass: 'bg-[#2C5E3B]' },
  approved: { label: 'Disetujui', colorClass: 'text-[#2C5E3B]', dotClass: 'bg-[#2C5E3B]' },
  paid: { label: 'Dibayar', colorClass: 'text-[#2C5E3B]', dotClass: 'bg-[#2C5E3B]' },
  proposed: { label: 'Diajukan', colorClass: 'text-[#A0562F]', dotClass: 'bg-[#C47B52]' },
  revision_required: { label: 'Perlu Revisi', colorClass: 'text-[#9F2D2D]', dotClass: 'bg-[#C63D3D]' },
  rejected: { label: 'Ditolak', colorClass: 'text-[#9F2D2D]', dotClass: 'bg-[#C63D3D]' },
  present: { label: 'Hadir', colorClass: 'text-[#2C5E3B]', dotClass: 'bg-[#2C5E3B]' },
  late: { label: 'Terlambat', colorClass: 'text-[#A0562F]', dotClass: 'bg-[#C47B52]' },
  open: { label: 'Terbuka', colorClass: 'text-[#9F2D2D]', dotClass: 'bg-[#C63D3D]' },
  investigating: { label: 'Ditangani', colorClass: 'text-[#A0562F]', dotClass: 'bg-[#C47B52]' },
  resolved: { label: 'Selesai', colorClass: 'text-[#2C5E3B]', dotClass: 'bg-[#2C5E3B]' },
  closed: { label: 'Ditutup', colorClass: 'text-[#5E6961]', dotClass: 'bg-[#9CA69F]' },
  invited: { label: 'Diundang', colorClass: 'text-[#4E6B82]', dotClass: 'bg-[#8FA8BB]' },
};

export function StatusText({ status }: { status: string }) {
  const info = STATUS_MAP[status] ?? {
    label: status,
    colorClass: 'text-[#5E6961]',
    dotClass: 'bg-[#9CA69F]',
  };
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${info.colorClass}`}>
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${info.dotClass}`} aria-hidden="true" />
      <span>{info.label}</span>
    </span>
  );
}

export function PrimaryButton({
  children,
  onClick,
  type = 'button',
  disabled = false,
  className = '',
}: {
  children: React.ReactNode;
  onClick?: () => void;
  type?: 'button' | 'submit';
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium bg-[#202923] text-white hover:bg-[#313E36] active:scale-[0.99] transition-all disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap shrink-0 cursor-pointer ${className}`}
    >
      {children}
    </button>
  );
}

export function SecondaryButton({
  children,
  onClick,
  type = 'button',
  disabled = false,
  className = '',
}: {
  children: React.ReactNode;
  onClick?: () => void;
  type?: 'button' | 'submit';
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium bg-white text-[#202923] border border-[#D4D9CD] hover:bg-[#F4F5F1] active:scale-[0.99] transition-all disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap shrink-0 cursor-pointer ${className}`}
    >
      {children}
    </button>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <SurfaceCard className="p-8 text-center">
      <div className="mx-auto w-10 h-10 rounded-full bg-[#F4F5F1] flex items-center justify-center text-[#5E6961] mb-3">
        <Clock className="w-5 h-5" />
      </div>
      <h3 className="text-base font-semibold text-[#202923]">{title}</h3>
      <p className="text-sm text-[#5E6961] max-w-md mx-auto mt-1">{description}</p>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </SurfaceCard>
  );
}

export function ErrorBanner({
  message,
  onDismiss,
}: {
  message: string;
  onDismiss?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex items-start justify-between gap-3 p-3.5 rounded-lg bg-[#FDF3F2] border border-[#F2C7C4] text-[#8E2622] text-sm"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
        <span>{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Tutup pesan kesalahan"
          className="p-1 hover:bg-[#F8DFDD] rounded cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

export function SuccessToast({
  message,
  onDismiss,
}: {
  message: string;
  onDismiss: () => void;
}) {
  return (
    <div
      role="status"
      className="fixed bottom-20 lg:bottom-6 right-4 left-4 sm:left-auto sm:w-96 z-50 flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#202923] text-white shadow-lg"
    >
      <div className="flex items-center gap-2.5 text-sm">
        <CheckCircle2 className="w-4 h-4 text-[#A8B79F] shrink-0" />
        <span>{message}</span>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Tutup notifikasi"
        className="p-1 text-white/70 hover:text-white cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

export function ModalDialog({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#202923]/40 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full sm:max-w-lg bg-white border border-[#E2E5DC] rounded-t-2xl sm:rounded-xl max-h-[90vh] overflow-y-auto p-5 sm:p-6 pb-safe">
        <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#E2E5DC]">
          <h3 className="text-lg font-bold text-[#202923]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#5E6961] hover:bg-[#F4F5F1] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="pt-4">{children}</div>
      </div>
    </div>
  );
}

export function SafeImage({
  src,
  alt,
  className = '',
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#ECEFE8] text-[#5E6961] p-4 ${className}`}
        aria-label={alt}
      >
        <ImageIcon className="w-6 h-6 mb-1 opacity-60" />
        <span className="text-xs text-center line-clamp-1">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function LoadingSkeleton() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="h-8 w-56 bg-[#E5E8DF] rounded-lg" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-28 bg-white border border-[#E2E5DC] rounded-xl" />
        ))}
      </div>
      <div className="h-64 bg-white border border-[#E2E5DC] rounded-xl" />
    </div>
  );
}
