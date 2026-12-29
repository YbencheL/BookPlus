import { AlertCircle, BookX, RefreshCw } from 'lucide-react';

export function ErrorBanner({ title = 'Something went wrong', message, onRetry }) {
  return (
    <div
      role="alert"
      className="bg-primary-container border border-error/25 rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-error shrink-0 mt-0.5" aria-hidden="true" />
        <div className="flex flex-col gap-0.5">
          <p className="text-title-md text-on-primary-container">{title}</p>
          {message && (
            <p className="text-body-md text-on-primary-container/90">{message}</p>
          )}
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded bg-primary hover:bg-primary-hover text-on-primary text-label-md self-start sm:self-auto transition-colors duration-120 shrink-0"
        >
          <RefreshCw className="w-4 h-4" aria-hidden="true" />
          <span>Retry</span>
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, description, action, icon: Icon = BookX }) {
  return (
    <div className="bg-surface-container rounded-lg p-8 sm:p-12 flex flex-col items-center text-center gap-3">
      <span className="w-12 h-12 rounded-full bg-surface flex items-center justify-center text-on-surface-variant">
        <Icon className="w-6 h-6" aria-hidden="true" />
      </span>
      <h3 className="text-title-lg text-on-surface">{title}</h3>
      {description && (
        <p className="text-body-md text-on-surface-variant max-w-md">{description}</p>
      )}
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}
