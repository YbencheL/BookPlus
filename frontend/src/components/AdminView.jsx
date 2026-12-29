import { Link } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Download,
  ImagePlus,
  Loader2,
  Package,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import BookCover from './BookCover.jsx';
import { formatMad, joinAuthors } from '../lib/format.js';

const LANGUAGE_CODES = [
  { code: 'FR', labelKey: 'language.fr' },
  { code: 'EN', labelKey: 'language.en' },
  { code: 'AR', labelKey: 'language.ar' },
  { code: 'MA', labelKey: 'language.ma' },
];

const FORMAT_CODES = [
  { code: 'PAPERBACK', labelKey: 'format.PAPERBACK' },
  { code: 'HARDCOVER', labelKey: 'format.HARDCOVER' },
  { code: 'POCKET', labelKey: 'format.POCKET' },
];

const IMAGE_TYPES = ['FRONT', 'BACK', 'SPINE', 'INTERIOR', 'IRL_PHOTO'];

const ORDER_STATUSES = [
  'PENDING',
  'CONFIRMED',
  'PACKING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
];

function getStatusBadgeClass(status) {
  switch (status) {
    case 'DELIVERED':
      return 'bg-secondary text-on-secondary';
    case 'CONFIRMED':
    case 'SHIPPED':
      return 'bg-secondary-container text-on-secondary-container';
    case 'PACKING':
      return 'bg-[#FEF3C7] text-warning';
    case 'CANCELLED':
      return 'bg-primary-container text-on-primary-container';
    case 'PENDING':
    default:
      return 'bg-surface text-on-surface border border-outline-variant';
  }
}

function formatOrderDate(iso) {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '—';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(parsed);
}

function TableSkeleton({ t }) {
  return (
    <div
      className="flex flex-col gap-2.5 animate-pulse"
      aria-busy="true"
      aria-label={t('common.loading')}
    >
      <div className="h-14 rounded bg-surface" />
      <div className="h-14 rounded bg-surface" />
      <div className="h-14 rounded bg-surface" />
    </div>
  );
}

export default function AdminView({
  isAdmin = false,
  activeTab = 'books',
  onTabChange,
  categories = [],
  books = [],
  booksLoading = false,
  importForm = {},
  onImportFieldChange,
  onImportSubmit,
  importing = false,
  bookForm = {},
  showBookForm = false,
  onToggleBookForm,
  onBookFieldChange,
  onBookSubmit,
  savingBook = false,
  onDeleteBook,
  selectedBookId = '',
  onSelectBook,
  selectedBookDetail = null,
  imageForm = {},
  onImageFieldChange,
  onImageUpload,
  uploadingImage = false,
  onDeleteImage,
  orders = [],
  ordersLoading = false,
  updatingOrderId = null,
  onOrderStatusChange,
  banner = null,
  error = null,
  t,
}) {
  if (!isAdmin) {
    return (
      <div className="bg-surface-container rounded-lg p-8 sm:p-12 flex flex-col items-center text-center gap-4">
        <span className="w-14 h-14 rounded-full bg-primary-container flex items-center justify-center text-error">
          <ShieldAlert className="w-7 h-7" aria-hidden="true" />
        </span>
        <h1 className="font-display text-headline-md text-on-surface">
          {t('admin.accessDeniedTitle')}
        </h1>
        <p className="text-body-md text-on-surface-variant max-w-md">
          {t('admin.accessDeniedDesc')}
        </p>
        <Link
          to="/"
          className="px-6 py-2.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-label-md transition-colors duration-120 mt-1"
        >
          {t('common.backToHome')}
        </Link>
      </div>
    );
  }

  const safeCategories = Array.isArray(categories) ? categories : [];
  const safeBooks = Array.isArray(books) ? books : [];
  const safeOrders = Array.isArray(orders) ? orders : [];
  const galleryImages = Array.isArray(selectedBookDetail?.images)
    ? selectedBookDetail.images
    : [];
  const selectedCategoryIds = Array.isArray(bookForm.categoryIds)
    ? bookForm.categoryIds.map((id) => String(id))
    : [];

  const tabs = [
    { key: 'books', label: t('admin.tabs.books'), icon: BookOpen, count: safeBooks.length || null },
    {
      key: 'images',
      label: t('admin.tabs.images'),
      icon: ImagePlus,
      count: galleryImages.length || null,
    },
    { key: 'orders', label: t('admin.tabs.orders'), icon: Package, count: safeOrders.length || null },
  ];

  const inputClass =
    'w-full px-3.5 py-2.5 rounded bg-surface border border-outline-variant text-body-md text-on-surface placeholder:text-on-surface-variant/70 text-start transition-colors duration-120 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary';

  function toggleCategoryId(categoryId) {
    const idStr = String(categoryId);
    const current = Array.isArray(bookForm.categoryIds) ? bookForm.categoryIds : [];
    const exists = current.some((id) => String(id) === idStr);
    const next = exists
      ? current.filter((id) => String(id) !== idStr)
      : [...current, categoryId];
    onBookFieldChange?.('categoryIds', next);
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Crisp White Header */}
      <header className="bg-surface border border-outline-variant rounded-lg p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <span className="w-11 h-11 rounded-lg bg-primary-container text-primary flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" aria-hidden="true" />
          </span>
          <div className="flex flex-col gap-0.5 text-start min-w-0">
            <h1 className="font-display text-headline-md sm:text-headline-lg text-on-surface">
              {t('admin.title')}
            </h1>
            <p className="text-body-md text-on-surface-variant">
              {t('admin.subtitle')}
            </p>
          </div>
        </div>
      </header>

      {/* 3-Tab Switcher */}
      <div
        role="tablist"
        aria-label={t('admin.title')}
        className="border-b border-outline-variant flex items-center gap-2 overflow-x-auto no-scrollbar"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onTabChange?.(tab.key)}
              className={`px-4 py-3 text-label-lg border-b-2 -mb-px inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors duration-120 ${
                active
                  ? 'border-primary text-primary font-semibold'
                  : 'border-transparent text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
              {tab.count !== null && (
                <span
                  className={`px-2 py-0.5 rounded-full text-label-sm leading-none tabular-nums ${
                    active
                      ? 'bg-primary-container text-primary'
                      : 'bg-surface-container text-on-surface-variant'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Inline Feedback Alerts */}
      {banner && (
        <div
          role="status"
          className="bg-secondary-container border border-secondary/25 text-on-secondary-container rounded-md p-3.5 flex items-center gap-2.5"
        >
          <CheckCircle2 className="w-[18px] h-[18px] text-secondary shrink-0" aria-hidden="true" />
          <span className="text-body-md text-start break-words">{banner}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="bg-primary-container border border-error/25 text-on-primary-container rounded-md p-3.5 flex items-start gap-2.5"
        >
          <AlertCircle className="w-[18px] h-[18px] text-error shrink-0 mt-0.5" aria-hidden="true" />
          <div className="flex flex-col gap-0.5 text-start min-w-0">
            <span className="text-label-md font-semibold">{t('common.somethingWentWrong')}</span>
            <span className="text-body-md break-words">{error}</span>
          </div>
        </div>
      )}

      {/* BOOKS TAB */}
      {activeTab === 'books' && (
        <div role="tabpanel" className="flex flex-col gap-gutter-lg">
          {/* ISBN Import Card */}
          <section
            aria-labelledby="admin-import-heading"
            className="bg-surface-container rounded-lg p-5 sm:p-6 flex flex-col gap-gutter-md"
          >
            <div className="flex items-center gap-2 text-start">
              <Download className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
              <h2 id="admin-import-heading" className="text-title-lg text-on-surface">
                {t('admin.importHeading')}
              </h2>
            </div>

            <form onSubmit={onImportSubmit} noValidate className="flex flex-col gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                <div className="flex flex-col gap-1.5 lg:col-span-2">
                  <label htmlFor="admin-import-isbn" className="text-label-md text-on-surface text-start">
                    {t('admin.importIsbn')}
                  </label>
                  <input
                    id="admin-import-isbn"
                    type="text"
                    dir="ltr"
                    value={importForm.isbn ?? ''}
                    onChange={(e) => onImportFieldChange?.('isbn', e.target.value)}
                    placeholder={t('admin.importIsbnPlaceholder')}
                    className={`${inputClass} tabular-nums`}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="admin-import-price" className="text-label-md text-on-surface text-start">
                    {t('admin.importPrice')}
                  </label>
                  <input
                    id="admin-import-price"
                    type="number"
                    min="0"
                    step="0.01"
                    dir="ltr"
                    value={importForm.priceMad ?? ''}
                    onChange={(e) => onImportFieldChange?.('priceMad', e.target.value)}
                    className={`${inputClass} tabular-nums`}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="admin-import-stock" className="text-label-md text-on-surface text-start">
                    {t('admin.importStock')}
                  </label>
                  <input
                    id="admin-import-stock"
                    type="number"
                    min="0"
                    step="1"
                    dir="ltr"
                    value={importForm.stockQuantity ?? ''}
                    onChange={(e) => onImportFieldChange?.('stockQuantity', e.target.value)}
                    className={`${inputClass} tabular-nums`}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="admin-import-language" className="text-label-md text-on-surface text-start">
                    {t('admin.importLanguage')}
                  </label>
                  <select
                    id="admin-import-language"
                    value={importForm.language ?? 'FR'}
                    onChange={(e) => onImportFieldChange?.('language', e.target.value)}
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
                  <label htmlFor="admin-import-format" className="text-label-md text-on-surface text-start">
                    {t('admin.importFormat')}
                  </label>
                  <select
                    id="admin-import-format"
                    value={importForm.format ?? 'PAPERBACK'}
                    onChange={(e) => onImportFieldChange?.('format', e.target.value)}
                    className={inputClass}
                  >
                    {FORMAT_CODES.map((fmt) => (
                      <option key={fmt.code} value={fmt.code}>
                        {t(fmt.labelKey)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={importing}
                aria-busy={importing}
                className="px-5 py-2.5 rounded bg-primary hover:bg-primary-hover disabled:opacity-65 disabled:cursor-not-allowed text-on-primary text-label-md inline-flex items-center justify-center gap-2 self-start transition-colors duration-120"
              >
                {importing ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                ) : (
                  <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>{importing ? t('admin.importing') : t('admin.importButton')}</span>
              </button>
            </form>
          </section>

          {/* Books Inventory & Manual Creation */}
          <section
            aria-labelledby="admin-books-heading"
            className="bg-surface-container rounded-lg p-5 sm:p-6 flex flex-col gap-gutter-md"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="admin-books-heading" className="text-title-lg text-on-surface text-start">
                {t('admin.booksHeading')}
              </h2>
              <button
                type="button"
                onClick={onToggleBookForm}
                className={`px-4 py-2 rounded text-label-md inline-flex items-center gap-1.5 transition-colors duration-120 ${
                  showBookForm
                    ? 'bg-surface border border-outline-variant text-on-surface hover:bg-surface-variant'
                    : 'bg-on-surface hover:bg-primary text-surface'
                }`}
              >
                {!showBookForm && <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />}
                <span>{showBookForm ? t('admin.cancel') : t('admin.addBookButton')}</span>
              </button>
            </div>

            {showBookForm && (
              <form
                onSubmit={onBookSubmit}
                noValidate
                className="bg-surface border border-outline-variant rounded-lg p-5 flex flex-col gap-4"
              >
                <h3 className="text-title-md text-on-surface text-start">
                  {t('admin.createBookHeading')}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-2">
                    <label htmlFor="book-form-title" className="text-label-md text-on-surface text-start">
                      {t('admin.bookTitle')}
                    </label>
                    <input
                      id="book-form-title"
                      type="text"
                      value={bookForm.title ?? ''}
                      onChange={(e) => onBookFieldChange?.('title', e.target.value)}
                      className={inputClass}
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="book-form-isbn" className="text-label-md text-on-surface text-start">
                      {t('admin.bookIsbn')}
                    </label>
                    <input
                      id="book-form-isbn"
                      type="text"
                      dir="ltr"
                      value={bookForm.isbn13 ?? ''}
                      onChange={(e) => onBookFieldChange?.('isbn13', e.target.value)}
                      placeholder={t('admin.importIsbnPlaceholder')}
                      className={`${inputClass} tabular-nums`}
                    />
                  </div>

                  <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-2">
                    <label htmlFor="book-form-authors" className="text-label-md text-on-surface text-start">
                      {t('admin.bookAuthors')}
                    </label>
                    <input
                      id="book-form-authors"
                      type="text"
                      value={
                        Array.isArray(bookForm.authorNames)
                          ? bookForm.authorNames.join(', ')
                          : bookForm.authorNames ?? ''
                      }
                      onChange={(e) => onBookFieldChange?.('authorNames', e.target.value)}
                      className={inputClass}
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="book-form-publisher" className="text-label-md text-on-surface text-start">
                      {t('admin.publisher')}
                    </label>
                    <input
                      id="book-form-publisher"
                      type="text"
                      value={bookForm.publisher ?? ''}
                      onChange={(e) => onBookFieldChange?.('publisher', e.target.value)}
                      className={inputClass}
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="book-form-price" className="text-label-md text-on-surface text-start">
                      {t('admin.bookPrice')}
                    </label>
                    <input
                      id="book-form-price"
                      type="number"
                      min="0"
                      step="0.01"
                      dir="ltr"
                      value={bookForm.priceMad ?? ''}
                      onChange={(e) => onBookFieldChange?.('priceMad', e.target.value)}
                      className={`${inputClass} tabular-nums`}
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="book-form-stock" className="text-label-md text-on-surface text-start">
                      {t('admin.bookStock')}
                    </label>
                    <input
                      id="book-form-stock"
                      type="number"
                      min="0"
                      step="1"
                      dir="ltr"
                      value={bookForm.stockQuantity ?? ''}
                      onChange={(e) => onBookFieldChange?.('stockQuantity', e.target.value)}
                      className={`${inputClass} tabular-nums`}
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="book-form-language" className="text-label-md text-on-surface text-start">
                      {t('admin.importLanguage')}
                    </label>
                    <select
                      id="book-form-language"
                      value={bookForm.language ?? 'FR'}
                      onChange={(e) => onBookFieldChange?.('language', e.target.value)}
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
                    <label htmlFor="book-form-format" className="text-label-md text-on-surface text-start">
                      {t('admin.importFormat')}
                    </label>
                    <select
                      id="book-form-format"
                      value={bookForm.format ?? 'PAPERBACK'}
                      onChange={(e) => onBookFieldChange?.('format', e.target.value)}
                      className={inputClass}
                    >
                      {FORMAT_CODES.map((fmt) => (
                        <option key={fmt.code} value={fmt.code}>
                          {t(fmt.labelKey)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="book-form-pages" className="text-label-md text-on-surface text-start">
                      {t('admin.pageCount')}
                    </label>
                    <input
                      id="book-form-pages"
                      type="number"
                      min="1"
                      step="1"
                      dir="ltr"
                      value={bookForm.pageCount ?? ''}
                      onChange={(e) => onBookFieldChange?.('pageCount', e.target.value)}
                      className={`${inputClass} tabular-nums`}
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="book-form-year" className="text-label-md text-on-surface text-start">
                      {t('admin.publicationYear')}
                    </label>
                    <input
                      id="book-form-year"
                      type="number"
                      min="1400"
                      max="2100"
                      step="1"
                      dir="ltr"
                      value={bookForm.publicationYear ?? ''}
                      onChange={(e) => onBookFieldChange?.('publicationYear', e.target.value)}
                      className={`${inputClass} tabular-nums`}
                    />
                  </div>

                  <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-3">
                    <label htmlFor="book-form-cover" className="text-label-md text-on-surface text-start">
                      {t('admin.coverUrl')}
                    </label>
                    <input
                      id="book-form-cover"
                      type="url"
                      dir="ltr"
                      value={bookForm.coverImageUrl ?? ''}
                      onChange={(e) => onBookFieldChange?.('coverImageUrl', e.target.value)}
                      className={inputClass}
                    />
                  </div>

                  <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-3">
                    <label htmlFor="book-form-synopsis" className="text-label-md text-on-surface text-start">
                      {t('admin.synopsis')}
                    </label>
                    <textarea
                      id="book-form-synopsis"
                      rows={3}
                      value={bookForm.synopsis ?? ''}
                      onChange={(e) => onBookFieldChange?.('synopsis', e.target.value)}
                      className={inputClass}
                    />
                  </div>

                  {safeCategories.length > 0 && (
                    <div className="flex flex-col gap-2 sm:col-span-2 lg:col-span-3">
                      <span className="text-label-md text-on-surface text-start">
                        {t('admin.categories')}
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {safeCategories.map((cat) => {
                          const checked = selectedCategoryIds.includes(String(cat.id));
                          return (
                            <label
                              key={cat.id}
                              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-label-sm cursor-pointer transition-colors duration-120 ${
                                checked
                                  ? 'bg-primary-container border-primary text-on-primary-container'
                                  : 'bg-surface border-outline-variant text-on-surface hover:bg-surface-container'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleCategoryId(cat.id)}
                                className="w-3.5 h-3.5 rounded accent-primary"
                              />
                              <span>{cat.name}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2.5 pt-1">
                  <button
                    type="submit"
                    disabled={savingBook}
                    aria-busy={savingBook}
                    className="px-5 py-2.5 rounded bg-primary hover:bg-primary-hover disabled:opacity-65 disabled:cursor-not-allowed text-on-primary text-label-md inline-flex items-center gap-2 transition-colors duration-120"
                  >
                    {savingBook && (
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                    )}
                    <span>{savingBook ? t('admin.saving') : t('admin.saveBook')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onToggleBookForm}
                    className="px-4 py-2.5 rounded text-on-surface-variant hover:text-on-surface hover:bg-surface-container text-label-md transition-colors duration-120"
                  >
                    {t('admin.cancel')}
                  </button>
                </div>
              </form>
            )}

            {booksLoading ? (
              <TableSkeleton t={t} />
            ) : safeBooks.length === 0 ? (
              <div className="bg-surface border border-outline-variant rounded-lg p-8 text-center text-body-md text-on-surface-variant">
                {t('admin.noBooks')}
              </div>
            ) : (
              <div className="bg-surface border border-outline-variant rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-start border-collapse">
                    <thead>
                      <tr className="bg-surface-container/60 border-b border-outline-variant text-label-sm text-on-surface-variant uppercase tracking-wide">
                        <th className="py-3 px-4 text-start font-semibold">{t('admin.bookTitle')}</th>
                        <th className="py-3 px-4 text-start font-semibold whitespace-nowrap">{t('admin.bookIsbn')}</th>
                        <th className="py-3 px-4 text-start font-semibold whitespace-nowrap">{t('admin.bookPrice')}</th>
                        <th className="py-3 px-4 text-start font-semibold whitespace-nowrap">{t('admin.bookStock')}</th>
                        <th className="py-3 px-4 text-end font-semibold whitespace-nowrap">{t('admin.bookActions')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant">
                      {safeBooks.map((book) => {
                        const inStock = (Number(book.stockQuantity) || 0) > 0;
                        return (
                          <tr
                            key={book.id}
                            className="hover:bg-surface-container/50 transition-colors duration-120"
                          >
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-3 min-w-[200px]">
                                <div className="w-9 h-12 rounded-sm overflow-hidden bg-surface-container shrink-0">
                                  <BookCover
                                    src={book.coverImageUrl}
                                    title={book.title}
                                    language={book.language}
                                    placeholderCompact
                                  />
                                </div>
                                <div className="min-w-0 text-start">
                                  <Link
                                    to={`/books/${book.id}`}
                                    className="text-label-lg text-on-surface hover:text-primary line-clamp-1 font-semibold"
                                  >
                                    {book.title}
                                  </Link>
                                  <p className="text-label-sm text-on-surface-variant line-clamp-1">
                                    {joinAuthors(book.authors, t('common.unknownAuthor'))}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-body-md text-on-surface-variant tabular-nums whitespace-nowrap">
                              <span dir="ltr">{book.isbn13 || book.isbn10 || '—'}</span>
                            </td>
                            <td className="py-3 px-4 text-label-lg text-on-surface tabular-nums whitespace-nowrap">
                              <span dir="ltr">{formatMad(book.priceMad)}</span>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-label-sm font-semibold tabular-nums ${
                                  inStock
                                    ? 'bg-secondary-container text-on-secondary-container'
                                    : 'bg-primary-container text-on-primary-container'
                                }`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    inStock ? 'bg-secondary' : 'bg-error'
                                  }`}
                                  aria-hidden="true"
                                />
                                <span>{book.stockQuantity ?? 0}</span>
                              </span>
                            </td>
                            <td className="py-3 px-4 text-end whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => onDeleteBook?.(book.id)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-label-sm font-semibold text-error hover:bg-primary-container transition-colors duration-120"
                              >
                                <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>{t('admin.deleteBook')}</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* IMAGES TAB */}
      {activeTab === 'images' && (
        <div role="tabpanel" className="flex flex-col gap-gutter-lg">
          <section
            aria-labelledby="admin-images-heading"
            className="bg-surface-container rounded-lg p-5 sm:p-6 flex flex-col gap-gutter-md"
          >
            <h2 id="admin-images-heading" className="text-title-lg text-on-surface text-start">
              {t('admin.imagesHeading')}
            </h2>

            <div className="flex flex-col gap-1.5 max-w-xl">
              <label htmlFor="admin-image-book-select" className="text-label-md text-on-surface text-start">
                {t('admin.selectBook')}
              </label>
              <select
                id="admin-image-book-select"
                value={selectedBookId ?? ''}
                onChange={(e) => onSelectBook?.(e.target.value)}
                className={inputClass}
              >
                <option value="">—</option>
                {safeBooks.map((book) => (
                  <option key={book.id} value={book.id}>
                    {book.title} {book.isbn13 ? `(${book.isbn13})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <form
              onSubmit={onImageUpload}
              noValidate
              className="bg-surface border border-outline-variant rounded-lg p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 items-end"
            >
              <div className="flex flex-col gap-1.5">
                <label htmlFor="admin-image-type" className="text-label-md text-on-surface text-start">
                  {t('admin.imageType')}
                </label>
                <select
                  id="admin-image-type"
                  value={imageForm.imageType ?? 'FRONT'}
                  onChange={(e) => onImageFieldChange?.('imageType', e.target.value)}
                  disabled={!selectedBookId}
                  className={inputClass}
                >
                  {IMAGE_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {t(`admin.imageTypes.${type}`)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="admin-image-order" className="text-label-md text-on-surface text-start">
                  {t('admin.displayOrder')}
                </label>
                <input
                  id="admin-image-order"
                  type="number"
                  min="0"
                  step="1"
                  dir="ltr"
                  value={imageForm.displayOrder ?? 0}
                  onChange={(e) => onImageFieldChange?.('displayOrder', e.target.value)}
                  disabled={!selectedBookId}
                  className={`${inputClass} tabular-nums`}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="admin-image-file" className="text-label-md text-on-surface text-start">
                  {t('admin.imageFile')}
                </label>
                <input
                  id="admin-image-file"
                  type="file"
                  accept="image/*"
                  disabled={!selectedBookId}
                  onChange={(e) => onImageFieldChange?.('file', e.target.files?.[0] ?? null)}
                  className="w-full text-label-sm text-on-surface-variant file:me-3 file:py-2 file:px-3 file:rounded file:border-0 file:bg-surface-container file:text-label-sm file:font-semibold file:text-on-surface hover:file:bg-surface-variant disabled:opacity-50"
                />
              </div>

              <button
                type="submit"
                disabled={!selectedBookId || uploadingImage}
                aria-busy={uploadingImage}
                className="px-5 py-2.5 rounded bg-primary hover:bg-primary-hover disabled:opacity-60 disabled:cursor-not-allowed text-on-primary text-label-md inline-flex items-center justify-center gap-2 transition-colors duration-120"
              >
                {uploadingImage ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                ) : (
                  <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>{uploadingImage ? t('admin.uploading') : t('admin.uploadImage')}</span>
              </button>
            </form>

            {selectedBookId && (
              galleryImages.length === 0 ? (
                <div className="bg-surface border border-outline-variant rounded-lg p-8 text-center text-body-md text-on-surface-variant">
                  {t('admin.noImages')}
                </div>
              ) : (
                <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  {galleryImages.map((img) => (
                    <li
                      key={img.id}
                      className="bg-surface border border-outline-variant rounded-md overflow-hidden flex flex-col"
                    >
                      <div className="w-full aspect-[3/4] bg-surface-container overflow-hidden">
                        <img
                          src={img.imageUrl}
                          alt={t(`admin.imageTypes.${img.imageType}`)}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-2.5 flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-label-sm font-semibold text-on-surface truncate">
                            {t(`admin.imageTypes.${img.imageType}`)}
                          </span>
                          <span className="text-label-sm text-on-surface-variant tabular-nums shrink-0">
                            #{img.displayOrder ?? 0}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteImage?.(img.id)}
                          className="w-full py-1.5 rounded border border-outline-variant text-label-sm font-semibold text-error hover:bg-primary-container hover:border-error/30 inline-flex items-center justify-center gap-1 transition-colors duration-120"
                        >
                          <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{t('admin.deleteImage')}</span>
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )
            )}
          </section>
        </div>
      )}

      {/* ORDERS TAB */}
      {activeTab === 'orders' && (
        <section
          role="tabpanel"
          aria-labelledby="admin-orders-heading"
          className="bg-surface-container rounded-lg p-5 sm:p-6 flex flex-col gap-gutter-md"
        >
          <h2 id="admin-orders-heading" className="text-title-lg text-on-surface text-start">
            {t('admin.ordersHeading')}
          </h2>

          {ordersLoading ? (
            <TableSkeleton t={t} />
          ) : safeOrders.length === 0 ? (
            <div className="bg-surface border border-outline-variant rounded-lg p-8 text-center text-body-md text-on-surface-variant">
              {t('admin.noOrders')}
            </div>
          ) : (
            <div className="bg-surface border border-outline-variant rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-start border-collapse">
                  <thead>
                    <tr className="bg-surface-container/60 border-b border-outline-variant text-label-sm text-on-surface-variant uppercase tracking-wide">
                      <th className="py-3 px-4 text-start font-semibold whitespace-nowrap">{t('orders.orderNumber')}</th>
                      <th className="py-3 px-4 text-start font-semibold whitespace-nowrap">{t('orders.placedOn')}</th>
                      <th className="py-3 px-4 text-start font-semibold whitespace-nowrap">{t('orders.shippingCity')}</th>
                      <th className="py-3 px-4 text-start font-semibold whitespace-nowrap">{t('admin.orderTotal')}</th>
                      <th className="py-3 px-4 text-end font-semibold whitespace-nowrap">{t('admin.updateStatus')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant">
                    {safeOrders.map((order) => {
                      const isUpdating =
                        updatingOrderId !== null &&
                        String(updatingOrderId) === String(order.id);
                      const paymentLabel =
                        order.paymentMethod === 'CMI'
                          ? t('orders.paymentCMI')
                          : t('orders.paymentCOD');

                      return (
                        <tr
                          key={order.id ?? order.orderNumber}
                          className="hover:bg-surface-container/50 transition-colors duration-120"
                        >
                          <td className="py-3 px-4 whitespace-nowrap">
                            <Link
                              to={`/orders/${encodeURIComponent(order.orderNumber)}`}
                              className="text-label-lg font-semibold text-on-surface hover:text-primary tabular-nums"
                            >
                              <span dir="ltr">{order.orderNumber}</span>
                            </Link>
                          </td>
                          <td className="py-3 px-4 text-body-md text-on-surface-variant tabular-nums whitespace-nowrap">
                            {formatOrderDate(order.createdAt)}
                          </td>
                          <td className="py-3 px-4 text-start">
                            <p className="text-body-md text-on-surface">{order.shippingCity || '—'}</p>
                            <p className="text-label-sm text-on-surface-variant">{paymentLabel}</p>
                          </td>
                          <td className="py-3 px-4 text-label-lg font-semibold text-on-surface tabular-nums whitespace-nowrap">
                            <span dir="ltr">{formatMad(order.totalMad)}</span>
                          </td>
                          <td className="py-3 px-4 text-end whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-2">
                              <span
                                className={`hidden sm:inline-flex px-2.5 py-0.5 rounded-full text-label-sm font-semibold ${getStatusBadgeClass(
                                  order.status
                                )}`}
                              >
                                {t(`orders.status.${order.status}`)}
                              </span>
                              {isUpdating && (
                                <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" aria-hidden="true" />
                              )}
                              <select
                                aria-label={`${t('admin.updateStatus')} ${order.orderNumber}`}
                                value={order.status}
                                disabled={isUpdating}
                                onChange={(e) => onOrderStatusChange?.(order.id, e.target.value)}
                                className="px-2.5 py-1.5 rounded bg-surface border border-outline-variant text-label-sm text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50"
                              >
                                {ORDER_STATUSES.map((status) => (
                                  <option key={status} value={status}>
                                    {t(`orders.status.${status}`)}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
