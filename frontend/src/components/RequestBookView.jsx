import { AlertCircle, CheckCircle2, Loader2, MessageSquarePlus } from 'lucide-react';

const LANGUAGE_CODES = [
  { code: 'FR', labelKey: 'language.fr' },
  { code: 'EN', labelKey: 'language.en' },
  { code: 'AR', labelKey: 'language.ar' },
  { code: 'MA', labelKey: 'language.ma' },
];

export default function RequestBookView({
  form = {},
  onFieldChange,
  onSubmit,
  submitting = false,
  success = '',
  error = '',
  t,
}) {
  const inputClass =
    'w-full px-3.5 py-2.5 rounded-xl bg-surface border border-outline-variant/80 text-body-md text-on-surface placeholder:text-on-surface-variant/70 text-start transition-colors duration-120 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary min-h-[44px]';

  return (
    <div className="max-w-xl mx-auto py-8 px-1 flex flex-col gap-6 fade-in-fast">
      {/* Editorial Header with Red Vertical Accent Bar */}
      <header className="flex items-stretch gap-3.5 text-start">
        <span
          className="w-1.5 rounded-full bg-primary shrink-0"
          aria-hidden="true"
        />
        <div className="flex flex-col gap-1.5 min-w-0">
          <span className="text-label-sm font-semibold text-primary uppercase tracking-wider rtl:tracking-normal">
            {t('requestBook.navLabel')}
          </span>
          <h1 className="font-display text-headline-md sm:text-headline-lg text-on-surface">
            {t('requestBook.title')}
          </h1>
          <p className="text-body-md text-on-surface-variant leading-relaxed">
            {t('requestBook.subtitle')}
          </p>
        </div>
      </header>

      {/* Success Banner */}
      {success && (
        <div
          role="status"
          className="bg-secondary-container border border-secondary/25 text-on-secondary-container rounded-2xl p-4 flex items-start gap-3"
        >
          <CheckCircle2
            className="w-5 h-5 text-secondary shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <p className="text-body-md text-start break-words">
            {typeof success === 'string' ? success : t('requestBook.success')}
          </p>
        </div>
      )}

      {/* Inline Error Banner */}
      {error && (
        <div
          role="alert"
          className="bg-primary-container border border-error/25 text-on-primary-container rounded-2xl p-4 flex items-start gap-3"
        >
          <AlertCircle
            className="w-5 h-5 text-error shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="flex flex-col gap-0.5 text-start min-w-0">
            <span className="text-label-md font-semibold">
              {t('common.somethingWentWrong')}
            </span>
            <span className="text-body-md break-words">{error}</span>
          </div>
        </div>
      )}

      {/* Request Form */}
      <form
        onSubmit={onSubmit}
        className="bg-surface-container/65 rounded-2xl p-5 sm:p-7 flex flex-col gap-4"
      >
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="request-book-title"
            className="text-label-md text-on-surface text-start"
          >
            {t('requestBook.bookTitle')}
            <span className="text-primary ms-1" aria-hidden="true">
              *
            </span>
          </label>
          <input
            id="request-book-title"
            type="text"
            required
            value={form.title ?? ''}
            onChange={(event) => onFieldChange?.('title', event.target.value)}
            className={inputClass}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="request-book-author"
              className="text-label-md text-on-surface text-start"
            >
              {t('requestBook.author')}
            </label>
            <input
              id="request-book-author"
              type="text"
              value={form.author ?? ''}
              onChange={(event) => onFieldChange?.('author', event.target.value)}
              className={inputClass}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="request-book-isbn"
              className="text-label-md text-on-surface text-start"
            >
              {t('requestBook.isbn')}
            </label>
            <input
              id="request-book-isbn"
              type="text"
              dir="ltr"
              inputMode="text"
              value={form.isbn ?? ''}
              onChange={(event) => onFieldChange?.('isbn', event.target.value)}
              placeholder="978-..."
              className={`${inputClass} tabular-nums`}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="request-book-language"
              className="text-label-md text-on-surface text-start"
            >
              {t('requestBook.language')}
            </label>
            <select
              id="request-book-language"
              value={form.language ?? 'FR'}
              onChange={(event) => onFieldChange?.('language', event.target.value)}
              className={inputClass}
            >
              {LANGUAGE_CODES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {t(lang.labelKey)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="request-book-email"
              className="text-label-md text-on-surface text-start"
            >
              {t('requestBook.email')}
            </label>
            <input
              id="request-book-email"
              type="email"
              dir="ltr"
              value={form.email ?? ''}
              onChange={(event) => onFieldChange?.('email', event.target.value)}
              placeholder="name@example.com"
              className={inputClass}
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="request-book-notes"
            className="text-label-md text-on-surface text-start"
          >
            {t('requestBook.notes')}{' '}
            <span className="text-label-sm font-normal text-on-surface-variant">
              ({t('common.optional')})
            </span>
          </label>
          <textarea
            id="request-book-notes"
            rows={4}
            value={form.notes ?? ''}
            onChange={(event) => onFieldChange?.('notes', event.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-surface border border-outline-variant/80 text-body-md text-on-surface placeholder:text-on-surface-variant/70 text-start transition-colors duration-120 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        <div className="pt-1">
          <button
            type="submit"
            disabled={submitting}
            aria-busy={submitting}
            className="w-full sm:w-auto min-h-[44px] px-7 py-2.5 rounded-xl bg-primary hover:bg-primary-hover disabled:opacity-65 disabled:cursor-not-allowed text-on-primary text-label-lg font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-120"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
            ) : (
              <MessageSquarePlus className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {submitting ? t('requestBook.submitting') : t('requestBook.submit')}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}
