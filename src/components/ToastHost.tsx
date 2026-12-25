import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';

export interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

interface ToastHostProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastHost({ toasts, onDismiss }: ToastHostProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed top-4 right-4 z-[100] flex flex-col gap-2 max-w-[90vw] sm:max-w-sm pointer-events-none pt-safe"
      role="status"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const Icon =
          t.type === 'success' ? CheckCircle2 : t.type === 'error' ? AlertTriangle : Info;
        const accentClass =
          t.type === 'success'
            ? 'border-emerald-500/50 text-emerald-500'
            : t.type === 'error'
              ? 'border-rose-500/50 text-rose-500'
              : 'border-blue-500/50 text-blue-500';

        return (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg studio-surface shadow-lg border ${accentClass}`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span className="text-sm text-[var(--text-primary)] leading-snug flex-1">
              {t.message}
            </span>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              aria-label="关闭提示"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
