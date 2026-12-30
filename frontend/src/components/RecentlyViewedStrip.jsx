import { Link } from 'react-router-dom';
import BookCover from './BookCover.jsx';
import { formatMad, getBookPath, joinAuthors } from '../lib/format.js';

const GRID_SPAN_CLASSES = {
  1: 'lg:col-span-1',
  2: 'lg:col-span-2',
  3: 'lg:col-span-3',
  4: 'lg:col-span-4',
};

const INNER_GRID_CLASSES = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-2 sm:grid-cols-3',
  4: 'grid-cols-2 sm:grid-cols-4',
};

function ViewedBookCard({ book, compact = false }) {
  const href = getBookPath(book);
  const authorText = joinAuthors(book.authors, '');
  const hasPrice = book.priceMad !== null && book.priceMad !== undefined;

  return (
    <Link
      to={href}
      className={`group flex flex-col gap-2.5 book-card-lift rounded-lg p-2 ${
        compact ? 'w-[156px] sm:w-[172px] shrink-0' : 'h-full'
      }`}
    >
      <div className="relative w-full aspect-[3/4] rounded-md overflow-hidden bg-surface-container shadow-sm transition-shadow duration-200 group-hover:shadow-md">
        <BookCover
          src={book.coverImageUrl}
          title={book.title}
          author={authorText}
          language={book.language}
          placeholderCompact
          className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
        />
      </div>

      <p className="text-label-md text-on-surface group-hover:text-primary line-clamp-2 text-start leading-snug transition-colors duration-120">
        {book.title}
      </p>

      {hasPrice && (
        <p
          className="text-label-sm font-semibold text-on-surface tabular-nums text-start mt-auto"
          dir="ltr"
        >
          {formatMad(book.priceMad)}
        </p>
      )}
    </Link>
  );
}

export default function RecentlyViewedStrip({
  books = [],
  similarBooks = [],
  onClear,
  t,
}) {
  const list = Array.isArray(books) ? books.filter(Boolean).slice(0, 8) : [];
  if (list.length === 0) return null;

  const seenIds = new Set(list.map((b) => String(b.id)));
  const extras =
    list.length < 5 && Array.isArray(similarBooks)
      ? similarBooks
          .filter((b) => b && b.id !== undefined && !seenIds.has(String(b.id)))
          .slice(0, 8)
      : [];

  const showSplitLayout = list.length < 5 && extras.length > 0;
  const marqueeItems = extras.length > 0 ? [...extras, ...extras] : [];

  if (showSplitLayout) {
    return (
      <section
        aria-label={t('recentViewed.title')}
        className="pt-2 grid grid-cols-1 lg:grid-cols-5 gap-6 items-stretch"
      >
        {/* Strictly books the user actually opened */}
        <div className={`${GRID_SPAN_CLASSES[list.length]} flex flex-col gap-gutter-md min-w-0`}>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="w-1 h-5 rounded-full bg-primary shrink-0"
                aria-hidden="true"
              />
              <h2 className="font-display text-headline-md text-on-surface text-start truncate">
                {t('recentViewed.title')}
              </h2>
            </div>

            {onClear && (
              <button
                type="button"
                onClick={onClear}
                className="text-label-sm text-on-surface-variant hover:text-primary underline-offset-4 hover:underline transition-colors duration-120 shrink-0"
              >
                {t('recentViewed.clear')}
              </button>
            )}
          </div>

          <div className={`grid ${INNER_GRID_CLASSES[list.length]} gap-4 items-stretch`}>
            {list.map((book) => (
              <ViewedBookCard
                key={book.id ?? book.isbn13 ?? book.title}
                book={book}
              />
            ))}
          </div>
        </div>

        {/* Framed smooth scrolling marquee of recommendations based on viewed book */}
        <div
          className={`${GRID_SPAN_CLASSES[5 - list.length]} flex flex-col gap-3 min-w-0 rounded-2xl bg-gradient-to-br from-surface-container/80 via-surface-container/50 to-primary-container/20 p-4 sm:p-5 overflow-hidden`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-1 h-5 rounded-full bg-primary shrink-0"
              aria-hidden="true"
            />
            <h2 className="font-display text-title-lg text-on-surface text-start truncate">
              {t('recentViewed.youMayLike')}
            </h2>
          </div>

          <div className="marquee-container relative overflow-hidden -mx-1 px-1 flex-1 flex items-center">
            <div
              className="marquee-track flex items-stretch gap-4"
              style={{ animationDuration: '70s' }}
            >
              {marqueeItems.map((book, idx) => (
                <div
                  key={`${book.id ?? book.isbn13 ?? book.title}-${idx}`}
                  className="w-[144px] sm:w-[156px] shrink-0"
                >
                  <ViewedBookCard book={book} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    );
  }

  const useCompactRow = list.length > 5;

  return (
    <section
      aria-labelledby="recently-viewed-heading"
      className="pt-2 flex flex-col gap-gutter-md"
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="w-1 h-5 rounded-full bg-primary shrink-0"
            aria-hidden="true"
          />
          <h2
            id="recently-viewed-heading"
            className="font-display text-headline-md text-on-surface text-start truncate"
          >
            {t('recentViewed.title')}
          </h2>
        </div>

        {onClear && (
          <button
            type="button"
            onClick={onClear}
            className="text-label-md text-on-surface-variant hover:text-primary underline-offset-4 hover:underline transition-colors duration-120 shrink-0"
          >
            {t('recentViewed.clear')}
          </button>
        )}
      </div>

      {useCompactRow ? (
        <div className="curated-row">
          {list.map((book) => (
            <ViewedBookCard
              key={book.id ?? book.isbn13 ?? book.title}
              book={book}
              compact
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 items-stretch">
          {list.map((book) => (
            <ViewedBookCard
              key={book.id ?? book.isbn13 ?? book.title}
              book={book}
            />
          ))}
        </div>
      )}
    </section>
  );
}
