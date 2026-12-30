import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ShoppingCart, X } from 'lucide-react';
import BookCover from './BookCover.jsx';
import {
  displayIsbn,
  formatCompactBadge,
  formatIsbn13,
  formatMad,
  getBookPath,
  joinAuthors,
} from '../lib/format.js';

const KNOWN_FORMATS = new Set(['PAPERBACK', 'HARDCOVER', 'POCKET']);

export default function QuickPreviewModal({ book, onClose, onAddToCart, t }) {
  useEffect(() => {
    if (!book) return undefined;

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onClose?.();
      }
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [book, onClose]);

  if (!book) return null;

  const detailHref = getBookPath(book);
  const authorLabel = joinAuthors(book.authors, t('common.unknownAuthor'));
  const primaryAuthorName =
    Array.isArray(book.authors) && book.authors[0]?.name ? book.authors[0].name : null;

  const formatKey = String(book.format || '').toUpperCase();
  const formatBadge = book.format
    ? KNOWN_FORMATS.has(formatKey)
      ? t(`format.short.${formatKey}`)
      : formatCompactBadge(book.format)
    : '';

  const isbnRaw = book.isbn13 || displayIsbn(book);
  const isbnDisplay = book.isbn13 ? formatIsbn13(book.isbn13) : isbnRaw;
  const synopsisText = typeof book.synopsis === 'string' && book.synopsis.trim()
    ? book.synopsis.trim()
    : '';

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={() => onClose?.()}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-preview-title"
        onClick={(event) => event.stopPropagation()}
        className="relative bg-surface max-w-2xl w-full max-h-[90vh] overflow-y-auto rounded-xl shadow-2xl border border-outline-variant fade-in-fast"
      >
        <button
          type="button"
          onClick={() => onClose?.()}
          aria-label={t('quickPreview.close')}
          className="absolute top-3 end-3 z-10 w-8 h-8 rounded-full bg-surface-container hover:bg-surface-variant text-on-surface inline-flex items-center justify-center transition-colors duration-120"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-5 sm:gap-6 p-5 sm:p-6">
          <div className="mx-auto sm:mx-0 w-44 sm:w-full aspect-[3/4] rounded-md overflow-hidden bg-surface-container shrink-0">
            <BookCover
              src={book.coverImageUrl}
              alt={t('bookCard.coverAlt', { title: book.title })}
              title={book.title}
              author={authorLabel}
              language={book.language}
            />
          </div>

          <div className="flex flex-col gap-3 min-w-0 text-start pe-0 sm:pe-6">
            <div className="flex flex-wrap items-center gap-1.5">
              {book.language && (
                <span className="px-2 py-0.5 rounded bg-on-surface text-surface text-[11px] font-bold leading-none">
                  {book.language}
                </span>
              )}
              {formatBadge && (
                <span className="px-2 py-0.5 rounded bg-surface-container border border-outline-variant text-on-surface text-[11px] font-semibold leading-none">
                  {formatBadge}
                </span>
              )}
            </div>

            <div className="flex flex-col gap-1 min-w-0">
              <h2
                id="quick-preview-title"
                className="font-display text-headline-md text-on-surface leading-snug"
              >
                {book.title}
              </h2>

              {primaryAuthorName ? (
                <Link
                  to={`/catalog?author=${encodeURIComponent(primaryAuthorName)}`}
                  onClick={() => onClose?.()}
                  aria-label={t('bookCard.viewAuthor', { author: authorLabel })}
                  className="text-body-md font-medium text-on-surface-variant hover:text-primary hover:underline self-start transition-colors duration-120"
                >
                  {authorLabel}
                </Link>
              ) : (
                <p className="text-body-md font-medium text-on-surface-variant">
                  {authorLabel}
                </p>
              )}
            </div>

            {isbnDisplay && (
              <p
                className="text-label-sm text-on-surface-variant tabular-nums"
                dir="ltr"
              >
                {t('common.isbn')}: {isbnDisplay}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 py-2 border-y border-outline-variant">
              <span
                className="font-display text-headline-md text-on-surface tabular-nums font-bold"
                dir="ltr"
              >
                {formatMad(book.priceMad)}
              </span>

              {book.inStock ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-label-sm font-semibold">
                  <span className="w-2 h-2 rounded-full bg-secondary shrink-0" aria-hidden="true" />
                  <span>{t('common.inStock')}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-container text-on-surface-variant text-label-sm font-semibold">
                  <span className="w-2 h-2 rounded-full bg-outline shrink-0" aria-hidden="true" />
                  <span>{t('common.outOfStock')}</span>
                </span>
              )}
            </div>

            <p className="text-body-md text-on-surface-variant line-clamp-4 leading-relaxed">
              {synopsisText || t('quickPreview.noSynopsis')}
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-2 mt-auto">
              <button
                type="button"
                onClick={() => onAddToCart?.(book)}
                disabled={!book.inStock}
                className="flex-1 px-4 py-2.5 rounded-lg bg-primary hover:bg-primary-hover disabled:bg-surface-variant disabled:text-on-surface-variant disabled:cursor-not-allowed text-on-primary text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-120"
              >
                <ShoppingCart className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t('bookDetail.addToCart')}</span>
              </button>

              <Link
                to={detailHref}
                onClick={() => onClose?.()}
                className="px-4 py-2.5 rounded-lg bg-surface border border-outline-variant hover:border-primary hover:text-primary text-on-surface text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-120 whitespace-nowrap"
              >
                <span>{t('quickPreview.viewDetails')}</span>
                <ArrowRight className="w-4 h-4 shrink-0 rtl-flip" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
