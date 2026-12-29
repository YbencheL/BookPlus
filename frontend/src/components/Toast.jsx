import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

export default function Toast({ toasts = [], onDismiss }) {
  const list = Array.isArray(toasts) ? toasts : [];
  if (list.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-relevant="additions"
      className="fixed bottom-5 end-5 z-[60] flex flex-col gap-2 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none"
    >
      {list.map((toast) => {
        const isError = toast.type === 'error';
        return (
          <div
            key={toast.id}
            role={isError ? 'alert' : 'status'}
            className="pointer-events-auto bg-on-surface text-surface rounded-lg shadow-xl border border-on-surface-variant/30 px-4 py-3 flex items-center gap-3 toast-in"
          >
            {isError ? (
              <AlertCircle
                className="w-5 h-5 text-primary shrink-0"
                aria-hidden="true"
              />
            ) : (
              <CheckCircle2
                className="w-5 h-5 text-[#4ADE80] shrink-0"
                aria-hidden="true"
              />
            )}

            <p className="flex-1 min-w-0 text-body-md text-surface text-start break-words">
              {toast.message}
            </p>

            {toast.actionLabel && toast.actionTo && (
              <Link
                to={toast.actionTo}
                onClick={() => onDismiss?.(toast.id)}
                className="text-label-sm font-semibold text-primary-container underline underline-offset-2 hover:text-surface whitespace-nowrap shrink-0 transition-colors duration-120"
              >
                {toast.actionLabel}
              </Link>
            )}

            <button
              type="button"
              onClick={() => onDismiss?.(toast.id)}
              aria-label="Dismiss notification"
              className="p-1 -me-1 rounded text-surface/70 hover:text-surface hover:bg-surface/10 shrink-0 transition-colors duration-120"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
