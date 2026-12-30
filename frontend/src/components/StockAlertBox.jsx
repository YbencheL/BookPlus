import { AlertCircle, Bell, CheckCircle2, Loader2 } from 'lucide-react';

export default function StockAlertBox({
  email = '',
  onEmailChange,
  onSubmit,
  submitting = false,
  success = false,
  error = null,
  t,
}) {
  return (
    <section
      aria-labelledby="stock-alert-heading"
      className="bg-surface-container border border-outline-variant rounded-lg p-5 flex flex-col gap-3"
    >
      <div className="flex items-start gap-3">
        <span
          className="w-9 h-9 rounded-full bg-surface border border-outline-variant flex items-center justify-center text-on-surface shrink-0"
          aria-hidden="true"
        >
          <Bell className="w-4 h-4" />
        </span>
        <div className="flex flex-col gap-0.5 text-start min-w-0">
          <h3 id="stock-alert-heading" className="text-title-md text-on-surface">
            {t('stockAlert.heading')}
          </h3>
          <p className="text-body-md text-on-surface-variant">
            {t('stockAlert.desc')}
          </p>
        </div>
      </div>

      {success ? (
        <div
          role="status"
          className="bg-secondary-container border border-secondary/25 text-on-secondary-container rounded-md p-3 flex items-center gap-2.5"
        >
          <CheckCircle2 className="w-4 h-4 text-secondary shrink-0" aria-hidden="true" />
          <span className="text-body-md text-start">
            {typeof success === 'string' ? success : t('stockAlert.success')}
          </span>
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="flex flex-col sm:flex-row gap-2.5">
          <label htmlFor="stock-alert-email" className="sr-only">
            {t('auth.emailLabel')}
          </label>
          <input
            id="stock-alert-email"
            type="email"
            dir="ltr"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => onEmailChange?.(event.target.value)}
            placeholder="name@example.com"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'stock-alert-error' : undefined}
            className={`flex-1 min-w-0 px-3.5 py-2.5 rounded bg-surface border text-body-md text-on-surface placeholder:text-on-surface-variant/70 text-start transition-colors duration-120 focus:outline-none focus:ring-1 ${
              error
                ? 'border-error ring-1 ring-error/30 bg-primary-container/20 focus:border-error focus:ring-error/40'
                : 'border-outline-variant focus:border-primary focus:ring-primary'
            }`}
          />
          <button
            type="submit"
            disabled={submitting}
            aria-busy={submitting}
            className="px-5 py-2.5 rounded bg-on-surface hover:bg-on-surface/90 disabled:opacity-60 disabled:cursor-not-allowed text-surface text-label-md inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors duration-120"
          >
            {submitting && (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
            )}
            <span>{t('stockAlert.submit')}</span>
          </button>
        </form>
      )}

      {error && (
        <p
          id="stock-alert-error"
          role="alert"
          className="text-label-sm font-medium text-error text-start inline-flex items-start gap-1.5"
        >
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
    </section>
  );
}
