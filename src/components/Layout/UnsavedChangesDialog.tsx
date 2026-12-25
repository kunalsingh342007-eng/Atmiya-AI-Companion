import React, { useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';

interface UnsavedChangesDialogProps {
  kind: 'wardrobe' | 'settings' | null;
  onStay: () => void;
  onDiscard: () => void;
  onApplyAndLeave?: () => void;
}

export const UnsavedChangesDialog: React.FC<UnsavedChangesDialogProps> = ({
  kind,
  onStay,
  onDiscard,
  onApplyAndLeave,
}) => {
  useEffect(() => {
    if (!kind) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onStay();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [kind, onStay]);

  if (!kind) return null;

  const isWardrobe = kind === 'wardrobe';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="unsaved-dialog-title"
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md rounded-2xl atmiya-modal p-5 sm:p-6 space-y-5 atmiya-blur-fade">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-500/35 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h2
              id="unsaved-dialog-title"
              className="text-sm sm:text-base font-bold text-[var(--text-primary)]"
            >
              {isWardrobe ? 'Unsaved appearance changes' : 'Unsaved settings or profile edits'}
            </h2>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {isWardrobe
                ? 'You have unapplied stage and room customizations. Would you like to apply them before leaving, or discard them?'
                : 'You have unsaved changes in Settings. Stay to click Save, or discard these edits and leave.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onStay}
            className="min-h-[40px] px-4 rounded-xl atmiya-btn-secondary text-xs font-semibold cursor-pointer"
          >
            Stay Here
          </button>
          <button
            type="button"
            onClick={onDiscard}
            className="min-h-[40px] px-4 rounded-xl bg-rose-50 dark:bg-rose-950/70 hover:bg-rose-100 dark:hover:bg-rose-900 border border-rose-200 dark:border-rose-500/40 text-xs font-semibold text-rose-700 dark:text-rose-200 cursor-pointer transition"
          >
            Discard &amp; Leave
          </button>
          {onApplyAndLeave && (
            <button
              type="button"
              onClick={onApplyAndLeave}
              className="min-h-[40px] px-4 rounded-xl atmiya-btn-primary text-xs font-semibold cursor-pointer"
            >
              Apply &amp; Leave
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
