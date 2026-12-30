import React, { useEffect, useState } from 'react';
import { Download, Moon, Scissors, Sun, X } from 'lucide-react';

export const SafeImage: React.FC<{
  src: string | null | undefined;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}> = ({ src, alt, className = '', fallbackLabel }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#1d1c19] via-[#151519] to-[#0f0f12] text-[#c9a24b]/80 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Scissors className="h-7 w-7 stroke-[1.5]" />
        {fallbackLabel && (
          <span className="mt-2 px-3 text-center text-xs text-[#d5d9e2]/70 truncate max-w-full">
            {fallbackLabel}
          </span>
        )}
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
};

export const ModalSheet: React.FC<{
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ open, title, onClose, children }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-sheet w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#fbfaf7] dark:bg-[#141418] border border-black/10 dark:border-[#c9a24b]/20 text-[#181715] dark:text-[#f2efe8] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-black/15 dark:bg-white/20 mx-auto mt-3" />
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 px-5 py-4 bg-[#fbfaf7]/95 dark:bg-[#141418]/95 backdrop-blur-md border-b border-black/10 dark:border-white/10">
          <h3 className="text-base font-bold truncate">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
};

export const ThemeToggle: React.FC<{
  dark: boolean;
  onToggle: () => void;
}> = ({ dark, onToggle }) => (
  <button
    type="button"
    onClick={onToggle}
    aria-label={dark ? 'تفعيل الوضع الفاتح' : 'تفعيل الوضع الداكن'}
    title={dark ? 'الوضع الفاتح' : 'الوضع الداكن'}
    className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border border-black/10 dark:border-white/12 bg-white dark:bg-[#19191f] text-[#181715] dark:text-[#e0be6d] hover:border-[#c9a24b]/60 transition-colors"
  >
    {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
  </button>
);

export const ToastBanner: React.FC<{
  message: string | null;
  kind?: 'success' | 'error' | 'info';
  onDismiss: () => void;
}> = ({ message, kind = 'info', onDismiss }) => {
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(onDismiss, 4200);
    return () => clearTimeout(t);
  }, [message, onDismiss]);

  if (!message) return null;

  const tone =
    kind === 'error'
      ? 'bg-rose-950/95 border-rose-500/40 text-rose-100'
      : kind === 'success'
      ? 'bg-emerald-950/95 border-emerald-500/40 text-emerald-100'
      : 'bg-[#17171c]/95 border-[#c9a24b]/40 text-[#f2efe8]';

  return (
    <div className="fixed top-4 left-4 right-4 z-[60] flex justify-center pointer-events-none">
      <div
        role="status"
        className={`pointer-events-auto animate-fade-rise flex items-center justify-between gap-4 max-w-md w-full rounded-xl border px-4 py-3 text-sm shadow-xl backdrop-blur-md ${tone}`}
      >
        <span>{message}</span>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="إخفاء"
          className="text-white/70 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center text-center py-12 px-6 rounded-2xl border border-dashed border-black/15 dark:border-white/12 bg-black/[0.02] dark:bg-white/[0.02]">
    <div className="mb-3 text-[#c9a24b]/80">{icon}</div>
    <h4 className="text-base font-bold">{title}</h4>
    <p className="mt-1 text-sm text-[#5c5a55] dark:text-[#b2b7c3] max-w-sm">{description}</p>
    {action && <div className="mt-5">{action}</div>}
  </div>
);

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export const PWAInstallButton: React.FC = () => {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setInstalled(standalone);

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (installed || !deferred) return null;

  return (
    <button
      type="button"
      onClick={async () => {
        await deferred.prompt();
        const choice = await deferred.userChoice;
        if (choice.outcome === 'accepted') {
          setInstalled(true);
          setDeferred(null);
        }
      }}
      className="inline-flex items-center gap-2 rounded-xl border border-[#c9a24b]/40 bg-[#c9a24b]/10 px-4 py-2.5 text-sm font-medium text-[#8a6a1e] dark:text-[#e0be6d] hover:bg-[#c9a24b]/20 transition-colors whitespace-nowrap shrink-0"
    >
      <Download className="h-4 w-4" />
      تثبيت التطبيق
    </button>
  );
};

export const LoyaltyCardVisual: React.FC<{
  customerName: string;
  points: number;
  requiredPoints: number;
  enabled: boolean;
  earnedRewardsCount: number;
}> = ({ customerName, points, requiredPoints, enabled, earnedRewardsCount }) => {
  const req = Math.max(1, requiredPoints || 4);
  const pct = Math.min(100, Math.round((points / req) * 100));
  const remaining = Math.max(0, req - points);

  return (
    <div className="relative overflow-hidden rounded-3xl border border-[#c9a24b]/35 bg-gradient-to-br from-[#191713] via-[#111115] to-[#0a0a0c] p-6 text-[#f2efe8] shadow-xl">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs text-[#e0be6d]/85">بطاقة الولاء الرقمية</p>
          <h3 className="font-display-ar text-2xl font-bold mt-1 gold-shimmer-text">
            أحمد سامر سليمان
          </h3>
        </div>
        <div className="text-left">
          <p className="text-xs text-[#b2b7c3]">رصيد النقاط</p>
          <p className="text-2xl font-bold tabular-nums text-[#e0be6d]">
            {points} / {req}
          </p>
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between gap-2">
        {Array.from({ length: Math.min(req, 8) }).map((_, idx) => {
          const filled = idx < points;
          return (
            <div
              key={idx}
              className={`h-11 flex-1 rounded-xl border flex items-center justify-center transition-colors ${
                filled
                  ? 'border-[#e0be6d] bg-gradient-to-b from-[#d8b45c] to-[#a68232] text-[#0a0a0c]'
                  : 'border-white/15 bg-white/[0.04] text-white/30'
              }`}
            >
              <Scissors className="h-4 w-4" />
            </div>
          );
        })}
      </div>

      <div className="mt-5 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-l from-[#f0d797] to-[#b18b38] transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#d5d9e2]">
        <span>{customerName}</span>
        <span>
          {!enabled
            ? 'البرنامج متوقف مؤقتاً'
            : remaining === 0
            ? 'مكافأتك المجانية جاهزة'
            : `متبقٍ ${remaining} ${remaining === 1 ? 'قصة' : 'قصات'} للحلاقة المجانية`}
        </span>
      </div>

      {earnedRewardsCount > 0 && (
        <p className="mt-3 text-xs text-[#e0be6d] font-medium">
          لديك {earnedRewardsCount} مكافأة حلاقة مجانية غير مستبدلة
        </p>
      )}
    </div>
  );
};
