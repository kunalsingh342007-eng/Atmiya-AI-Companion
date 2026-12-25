import React from 'react';
import { AlertCircle, Check, Info } from 'lucide-react';

interface ToastBannerProps {
  message: string | null;
  topOffsetClass?: string;
  variant?: 'success' | 'info' | 'error';
}

export const ToastBanner: React.FC<ToastBannerProps> = ({
  message,
  topOffsetClass = 'top-16',
  variant = 'success',
}) => {
  if (!message) return null;

  const isError = variant === 'error';
  const isInfo = variant === 'info';

  return (
    <div
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      className={`fixed ${topOffsetClass} right-4 sm:right-6 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-xl atmiya-glass-strong text-[var(--text-primary)] text-xs font-medium atmiya-blur-fade max-w-[min(90vw,24rem)] ${
        isError
          ? 'border-rose-300 dark:border-rose-500/40'
          : isInfo
          ? 'border-[var(--accent-cyan-border)]'
          : 'border-[var(--accent-border)]'
      }`}
    >
      {isError ? (
        <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
      ) : isInfo ? (
        <Info className="w-4 h-4 text-[var(--accent-cyan)] shrink-0" />
      ) : (
        <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
      )}
      <span className="truncate leading-snug">{message}</span>
    </div>
  );
};
