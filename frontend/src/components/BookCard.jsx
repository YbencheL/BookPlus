import { Link } from 'react-router-dom';
import BookCover from './BookCover.jsx';
import { useI18n } from '../context/I18nContext.jsx';
import {
  displayIsbn,
  formatMad,
  getBookPath,
  joinAuthors,
} from '../lib/format.js';

export default function BookCard({ book }) {
  const { t } = useI18n();
  const path = getBookPath(book);
  const authorLabel = joinAuthors(book.authors, t('common.unknownAuthor'));
  const isbn = displayIsbn(book);

  return (
    <article className="group bg-surface rounded-md p-4 flex flex-col justify-between gap-gutter-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md h-full">
      <div className="flex flex-col gap-gutter-sm">
        <Link
          to={path}
          className="relative aspect-[3/4] rounded bg-surface-container overflow-hidden block"
          aria-label={t('bookCard.viewAria', { title: book.title })}
        >
          <BookCover
            src={book.coverImageUrl}
            alt={t('bookCard.coverAlt', { title: book.title })}
            title={book.title}
            author={authorLabel}
            language={book.language}
            className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
          />
          {book.language && (
            <span className="absolute top-2 start-2 px-2 py-0.5 rounded bg-on-surface text-surface text-label-sm font-semibold">
              {book.language}
            </span>
          )}
        </Link>

        <div className="flex flex-col gap-1">
          <Link
            to={path}
            className="text-title-md text-on-surface hover:text-primary transition-colors duration-120 line-clamp-2"
          >
            {book.title}
          </Link>
          <p className="text-body-md text-on-surface-variant line-clamp-1">
            {authorLabel}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-2 pt-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-title-md text-on-surface tabular-nums font-semibold" dir="ltr">
            {formatMad(book.priceMad)}
          </span>
          {book.inStock ? (
            <span className="inline-flex items-center gap-1 text-label-sm text-secondary shrink-0">
              <span
                className="w-2 h-2 rounded-full bg-secondary animate-pulse"
                aria-hidden="true"
              />
              <span>{t('common.inStock')}</span>
            </span>
          ) : (
            <span className="text-label-sm text-on-surface-variant shrink-0">
              {t('common.outOfStock')}
            </span>
          )}
        </div>

        <p className="text-label-sm text-on-surface-variant tabular-nums truncate" dir="ltr">
          {isbn ? `${t('common.isbn')}: ${isbn}` : t('common.isbnUnavailable')}
        </p>

        <Link
          to={path}
          className="w-full py-2 rounded bg-surface-container hover:bg-primary hover:text-on-primary text-on-surface text-label-md text-center transition-colors duration-120"
        >
          {t('bookCard.viewDetails')}
        </Link>
      </div>
    </article>
  );
}
