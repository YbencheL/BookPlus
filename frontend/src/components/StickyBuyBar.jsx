import { Loader2, ShoppingCart } from 'lucide-react';
import BookCover from './BookCover.jsx';
import { formatMad, joinAuthors } from '../lib/format.js';

export default function StickyBuyBar({ visible, book, adding = false, onAddToCart, t }) {
  if (!visible || !book) return null;

  const authorLabel = joinAuthors(book.authors, t('common.unknownAuthor'));

  return (
    <div
      role="region"
      aria-label={book.title}
      className="fixed inset-x-0 bottom-0 z-40 bg-surface/95 backdrop-blur border-t border-outline-variant shadow-[0_-4px_20px_rgba(0,0,0,0.08)] sticky-bar-enter"
    >
      <div className="max-w-screen-xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-12 rounded-sm overflow-hidden bg-surface-container shrink-0">
            <BookCover
              src={book.coverImageUrl}
              alt={t('bookCard.coverAlt', { title: book.title })}
              title={book.title}
              author={authorLabel}
              language={book.language}
              placeholderCompact
            />
          </div>

          <div className="flex flex-col min-w-0 text-start">
            <p className="text-label-lg text-on-surface truncate leading-tight">
              {book.title}
            </p>
            <p className="text-label-sm text-on-surface-variant truncate">
              {authorLabel}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 sm:gap-4 shrink-0">
          <span
            className="text-title-md sm:text-title-lg font-bold text-on-surface tabular-nums whitespace-nowrap"
            dir="ltr"
          >
            {formatMad(book.priceMad)}
          </span>

          <button
            type="button"
            onClick={() => onAddToCart?.(book)}
            disabled={!book.inStock || adding}
            aria-busy={adding}
            className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover disabled:bg-surface-variant disabled:text-on-surface-variant disabled:cursor-not-allowed text-on-primary text-label-md sm:text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-120 whitespace-nowrap"
          >
            {adding ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
            ) : (
              <ShoppingCart className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {adding ? t('bookDetail.addingToCart') : t('bookDetail.addToCart')}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
