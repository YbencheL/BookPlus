import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  BookMarked,
  Download,
  FileText,
  Loader2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import BookCover from './BookCover.jsx';
import { formatMad, getBookPath, joinAuthors } from '../lib/format.js';

function ListsSkeleton({ t }) {
  return (
    <div
      className="flex flex-col gap-4 animate-pulse"
      aria-busy="true"
      aria-label={t('common.loading')}
    >
      {[0, 1].map((idx) => (
        <div
          key={idx}
          className="bg-surface-container/65 rounded-2xl p-5 flex flex-col gap-4"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-2 flex-1">
              <div className="h-5 w-44 rounded-lg bg-surface-variant/70" />
              <div className="h-4 w-64 max-w-full rounded-lg bg-surface-variant/50" />
            </div>
            <div className="h-9 w-24 rounded-xl bg-surface-variant/60 shrink-0" />
          </div>
          <div className="flex gap-2">
            <div className="w-11 h-16 rounded-md bg-surface-variant/60" />
            <div className="w-11 h-16 rounded-md bg-surface-variant/60" />
            <div className="w-11 h-16 rounded-md bg-surface-variant/60" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function ReadingListsPanel({
  lists = [],
  loading = false,
  error = null,
  creating = false,
  exportingId = null,
  onCreateList,
  onDeleteList,
  onRemoveBook,
  onExportList,
  t,
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const safeLists = Array.isArray(lists) ? lists : [];

  const inputClass =
    'w-full px-3.5 py-2.5 rounded-xl bg-surface border border-outline-variant/80 text-body-md text-on-surface placeholder:text-on-surface-variant/70 text-start transition-colors duration-120 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary min-h-[44px] sm:min-h-[42px]';

  async function handleSubmit(event) {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName || creating) return;
    const result = await onCreateList?.({
      name: trimmedName,
      description: description.trim(),
    });
    if (result !== false) {
      setName('');
      setDescription('');
    }
  }

  return (
    <section
      role="tabpanel"
      aria-labelledby="reading-lists-heading"
      className="flex flex-col gap-5 fade-in-fast"
    >
      {/* Editorial Header */}
      <div className="flex flex-col gap-1 text-start">
        <h2
          id="reading-lists-heading"
          className="font-display text-headline-sm text-on-surface"
        >
          {t('lists.heading')}
        </h2>
        <p className="text-body-md text-on-surface-variant">
          {t('lists.subtitle')}
        </p>
      </div>

      {/* Compact Inline Create Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-surface-container/65 rounded-2xl p-5 flex flex-col gap-3.5"
      >
        <div className="flex items-center gap-2 text-start">
          <Plus className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
          <h3 className="text-title-md text-on-surface font-semibold">
            {t('lists.createHeading')}
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="flex flex-col gap-1.5 sm:col-span-4">
            <label
              htmlFor="reading-list-name"
              className="text-label-md text-on-surface text-start"
            >
              {t('lists.nameLabel')}
            </label>
            <input
              id="reading-list-name"
              type="text"
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={t('lists.namePlaceholder')}
              className={inputClass}
            />
          </div>

          <div className="flex flex-col gap-1.5 sm:col-span-5">
            <label
              htmlFor="reading-list-desc"
              className="text-label-md text-on-surface text-start"
            >
              {t('lists.descLabel')}{' '}
              <span className="text-label-sm font-normal text-on-surface-variant">
                ({t('common.optional')})
              </span>
            </label>
            <input
              id="reading-list-desc"
              type="text"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className={inputClass}
            />
          </div>

          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={creating || !name.trim()}
              aria-busy={creating}
              className="w-full min-h-[44px] sm:min-h-[42px] px-4 py-2.5 rounded-xl bg-on-surface hover:bg-on-surface/90 disabled:opacity-50 disabled:cursor-not-allowed text-surface text-label-md font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-120 whitespace-nowrap"
            >
              {creating ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
              ) : (
                <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>{creating ? t('lists.creating') : t('lists.createButton')}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Inline Error */}
      {error && (
        <div
          role="alert"
          className="bg-primary-container border border-error/25 text-on-primary-container rounded-2xl p-4 flex items-start gap-2.5"
        >
          <AlertCircle className="w-[18px] h-[18px] text-error shrink-0 mt-0.5" aria-hidden="true" />
          <div className="flex flex-col gap-0.5 text-start min-w-0">
            <span className="text-label-md font-semibold">{t('common.somethingWentWrong')}</span>
            <span className="text-body-md break-words">{error}</span>
          </div>
        </div>
      )}

      {/* Loading / Empty / Lists */}
      {loading ? (
        <ListsSkeleton t={t} />
      ) : safeLists.length === 0 ? (
        <div className="bg-surface-container/65 rounded-2xl p-10 flex flex-col items-center text-center gap-3">
          <span className="w-12 h-12 rounded-full bg-surface flex items-center justify-center text-on-surface-variant">
            <BookMarked className="w-6 h-6" aria-hidden="true" />
          </span>
          <p className="text-body-lg text-on-surface-variant max-w-md">
            {t('lists.empty')}
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-4">
          {safeLists.map((list) => {
            const listBooks = Array.isArray(list.books) ? list.books : [];
            const count = list.bookCount ?? listBooks.length;
            const exportKey = exportingId !== null && exportingId !== undefined ? String(exportingId) : '';
            const isExportingList =
              exportKey === String(list.id) ||
              exportKey.startsWith(`${list.id}:`) ||
              exportKey.startsWith(`${list.id}-`);
            const isExportingPdf =
              exportKey === `${list.id}:pdf` ||
              exportKey === `${list.id}-pdf` ||
              exportKey === String(list.id);
            const isExportingCsv =
              exportKey === `${list.id}:csv` ||
              exportKey === `${list.id}-csv` ||
              exportKey === String(list.id);

            return (
              <li
                key={list.id}
                className="bg-surface-container/65 rounded-2xl p-5 flex flex-col gap-4"
              >
                {/* Shelf Header */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex flex-col gap-1 min-w-0 text-start">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="text-title-lg text-on-surface font-semibold break-words">
                        {list.name}
                      </h3>
                      <span className="px-2.5 py-0.5 rounded-full bg-surface text-on-surface-variant text-label-sm font-semibold tabular-nums whitespace-nowrap">
                        {t('lists.bookCount', { count })}
                      </span>
                    </div>
                    {list.description && (
                      <p className="text-body-md text-on-surface-variant break-words">
                        {list.description}
                      </p>
                    )}
                  </div>

                  {/* Export & Delete Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onExportList?.(list.id, 'pdf')}
                      disabled={listBooks.length === 0 || isExportingList}
                      aria-busy={isExportingPdf}
                      className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-xl bg-surface hover:bg-primary-container disabled:opacity-45 disabled:cursor-not-allowed text-primary text-label-sm font-semibold inline-flex items-center gap-1.5 transition-colors duration-120 whitespace-nowrap"
                    >
                      {isExportingPdf ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                      ) : (
                        <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      )}
                      <span>{t('lists.exportPdf')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onExportList?.(list.id, 'csv')}
                      disabled={listBooks.length === 0 || isExportingList}
                      aria-busy={isExportingCsv}
                      className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-xl bg-on-surface hover:bg-on-surface/90 disabled:opacity-45 disabled:cursor-not-allowed text-surface text-label-sm font-semibold inline-flex items-center gap-1.5 transition-colors duration-120 whitespace-nowrap"
                    >
                      {isExportingCsv ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                      ) : (
                        <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      )}
                      <span>{t('lists.exportCsv')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteList?.(list.id)}
                      aria-label={t('lists.deleteList')}
                      title={t('lists.deleteList')}
                      className="touch-target min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] rounded-xl bg-surface hover:bg-primary-container text-on-surface-variant hover:text-error inline-flex items-center justify-center transition-colors duration-120 shrink-0"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Mini Cover Previews */}
                {listBooks.length > 0 && (
                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                    {listBooks.slice(0, 8).map((book) => {
                      const bookHref = getBookPath(book);
                      return (
                        <Link
                          key={`cover-${book.id}`}
                          to={bookHref}
                          title={book.title}
                          className="w-11 h-16 rounded-md overflow-hidden bg-surface shrink-0 block transition-transform duration-120 hover:-translate-y-0.5"
                        >
                          <BookCover
                            src={book.coverImageUrl}
                            title={book.title}
                            language={book.language}
                            placeholderCompact
                          />
                        </Link>
                      );
                    })}
                  </div>
                )}

                {/* Removable Book Rows */}
                {listBooks.length > 0 && (
                  <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {listBooks.map((book) => {
                      const bookId = book.bookId ?? book.id;
                      const bookHref = getBookPath(book);
                      const authorText = joinAuthors(book.authors, t('common.unknownAuthor'));

                      return (
                        <li
                          key={bookId}
                          className="bg-surface rounded-xl ps-3 pe-2 py-2 flex items-center justify-between gap-2.5 min-w-0"
                        >
                          <Link
                            to={bookHref}
                            className="flex flex-col min-w-0 flex-1 text-start group"
                          >
                            <span className="text-label-md text-on-surface group-hover:text-primary line-clamp-1 font-semibold transition-colors duration-120">
                              {book.title}
                            </span>
                            <span className="text-label-sm text-on-surface-variant line-clamp-1 flex items-center gap-1.5">
                              <span className="truncate">{authorText}</span>
                              {book.priceMad !== undefined && book.priceMad !== null && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="tabular-nums shrink-0" dir="ltr">
                                    {formatMad(book.priceMad)}
                                  </span>
                                </>
                              )}
                            </span>
                          </Link>

                          <button
                            type="button"
                            onClick={() => onRemoveBook?.(list.id, bookId)}
                            aria-label={`${t('lists.removeBook')} — ${book.title}`}
                            title={t('lists.removeBook')}
                            className="w-9 h-9 sm:w-7 sm:h-7 rounded-lg text-on-surface-variant hover:text-error hover:bg-primary-container inline-flex items-center justify-center shrink-0 transition-colors duration-120"
                          >
                            <X className="w-4 h-4 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
