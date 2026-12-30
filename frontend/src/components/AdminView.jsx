import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  Banknote,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  ImagePlus,
  Inbox,
  Loader2,
  Package,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
  XCircle,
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

function getRequestStatusBadgeClass(status) {
  switch (status) {
    case 'IMPORTED':
      return 'bg-secondary-container text-on-secondary-container';
    case 'REJECTED':
      return 'bg-primary-container text-on-primary-container';
    case 'PENDING':
    default:
      return 'bg-[#FEF3C7] text-warning';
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
  booksSearch = '',
  onBooksSearchChange,
  booksPage = 1,
  booksTotalPages = 1,
  booksTotalElements = 0,
  onBooksPageChange,
  importForm = {},
  onImportFieldChange,
  onImportSubmit,
  importing = false,
  isbnLookup = '',
  onIsbnLookupChange,
  onIsbnLookup,
  lookingUpIsbn = false,
  bookForm = {},
  showBookForm = false,
  onToggleBookForm,
  onBookFieldChange,
  onBookSubmit,
  savingBook = false,
  editingBookId = null,
  editingBookDetail = null,
  onEditBook,
  onCancelEditBook,
  onDeleteBook,
  selectedBookId = '',
  onSelectBook,
  selectedBookDetail = null,
  imageForm = {},
  onImageFieldChange,
  pendingImages = [],
  onAddPendingImage,
  onRemovePendingImage,
  onReplacePendingImage,
  onReplaceUploadedImage,
  onImageUpload,
  uploadingImage = false,
  onDeleteImage,
  orders = [],
  ordersLoading = false,
  updatingOrderId = null,
  onOrderStatusChange,
  analytics = null,
  analyticsLoading = false,
  onQuickRestock,
  bookRequests = [],
  bookRequestsLoading = false,
  onUpdateRequestStatus,
  onImportFromRequest,
  banner = null,
  error = null,
  t,
}) {
  const [restockValues, setRestockValues] = useState({});
  const [alertSearch, setAlertSearch] = useState('');
  const [alertPage, setAlertPage] = useState(1);
  const ALERTS_PAGE_SIZE = 10;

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
  const safeBookRequests = Array.isArray(bookRequests) ? bookRequests : [];
  const pendingRequestsCount = safeBookRequests.filter(
    (req) => (req?.status || 'PENDING') === 'PENDING',
  ).length;
  const lowStockBooks = Array.isArray(analytics?.lowStockBooks) ? analytics.lowStockBooks : [];
  const normalizedAlertQuery = alertSearch.trim().toLowerCase();
  const filteredLowStockBooks = normalizedAlertQuery
    ? lowStockBooks.filter((book) => {
        const titleMatch = String(book.title || '').toLowerCase().includes(normalizedAlertQuery);
        const isbnMatch = String(book.isbn13 || '').toLowerCase().includes(normalizedAlertQuery);
        return titleMatch || isbnMatch;
      })
    : lowStockBooks;
  const totalAlertPages = Math.max(1, Math.ceil(filteredLowStockBooks.length / ALERTS_PAGE_SIZE));
  const safeAlertPage = Math.min(Math.max(1, alertPage), totalAlertPages);
  const alertStartIdx = (safeAlertPage - 1) * ALERTS_PAGE_SIZE;
  const pagedLowStockBooks = filteredLowStockBooks.slice(
    alertStartIdx,
    alertStartIdx + ALERTS_PAGE_SIZE,
  );
  const totalOrdersCount = analytics?.totalOrders ?? 0;
  const pendingOrdersCount = analytics?.pendingOrders ?? 0;
  const revenueMad = analytics?.totalRevenueMad ?? analytics?.revenueMad ?? 0;
  const lowStockCount = analytics?.lowStockCount ?? lowStockBooks.length;
  const galleryImages = Array.isArray(selectedBookDetail?.images)
    ? selectedBookDetail.images
    : [];
  const editingBookImages = Array.isArray(editingBookDetail?.images)
    ? editingBookDetail.images
    : [];
  const isEditingBook =
    editingBookId !== null && editingBookId !== undefined && String(editingBookId) !== '';
  const isBookFormOpen = Boolean(showBookForm || isEditingBook);
  const selectedCategoryIds = Array.isArray(bookForm.categoryIds)
    ? bookForm.categoryIds.map((id) => String(id))
    : [];

  const tabs = [
    {
      key: 'books',
      label: t('admin.tabs.books'),
      icon: BookOpen,
      count: (booksTotalElements || safeBooks.length) || null,
    },
    {
      key: 'alerts',
      label: t('admin.tabs.alerts'),
      icon: AlertTriangle,
      count: lowStockCount || null,
    },
    { key: 'orders', label: t('admin.tabs.orders'), icon: Package, count: safeOrders.length || null },
    {
      key: 'requests',
      label: t('admin.tabs.requests'),
      icon: Inbox,
      count: pendingRequestsCount || null,
    },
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

  function handleCancelBookForm() {
    if (isEditingBook && typeof onCancelEditBook === 'function') {
      onCancelEditBook();
    } else {
      onToggleBookForm?.();
    }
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

      {/* KPI Analytics Cards */}
      {(analyticsLoading || analytics !== null) && (
        <section
          aria-label={t('admin.analytics.heading')}
          className="flex flex-col gap-gutter-md"
        >
          {analyticsLoading ? (
            <div
              className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md animate-pulse"
              aria-busy="true"
              aria-label={t('common.loading')}
            >
              {[0, 1, 2, 3].map((idx) => (
                <div key={idx} className="h-24 rounded-lg bg-surface-container" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md">
              <div className="bg-surface-container border border-outline-variant rounded-lg p-4 flex flex-col gap-2 text-start">
                <span className="inline-flex items-center justify-between gap-2 text-label-sm text-on-surface-variant">
                  <span>{t('admin.analytics.totalOrders')}</span>
                  <Package className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
                </span>
                <p className="font-display text-headline-md text-on-surface tabular-nums leading-none">
                  {totalOrdersCount}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onTabChange?.('orders')}
                className="bg-surface-container hover:border-primary/40 border border-outline-variant rounded-lg p-4 flex flex-col gap-2 text-start transition-colors duration-120 cursor-pointer"
              >
                <span className="inline-flex items-center justify-between gap-2 text-label-sm text-on-surface-variant w-full">
                  <span>{t('admin.analytics.pendingOrders')}</span>
                  <Clock
                    className={`w-4 h-4 shrink-0 ${
                      pendingOrdersCount > 0 ? 'text-warning' : 'text-on-surface-variant'
                    }`}
                    aria-hidden="true"
                  />
                </span>
                <p
                  className={`font-display text-headline-md tabular-nums leading-none ${
                    pendingOrdersCount > 0 ? 'text-warning' : 'text-on-surface'
                  }`}
                >
                  {pendingOrdersCount}
                </p>
              </button>

              <div className="bg-surface-container border border-outline-variant rounded-lg p-4 flex flex-col gap-2 text-start">
                <span className="inline-flex items-center justify-between gap-2 text-label-sm text-on-surface-variant">
                  <span>{t('admin.analytics.revenue')}</span>
                  <Banknote className="w-4 h-4 text-secondary shrink-0" aria-hidden="true" />
                </span>
                <p
                  className="font-display text-headline-md text-secondary tabular-nums leading-none"
                  dir="ltr"
                >
                  {formatMad(revenueMad)}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onTabChange?.('alerts')}
                className="bg-surface-container hover:border-primary/40 border border-outline-variant rounded-lg p-4 flex flex-col gap-2 text-start transition-colors duration-120 cursor-pointer"
              >
                <span className="inline-flex items-center justify-between gap-2 text-label-sm text-on-surface-variant w-full">
                  <span>{t('admin.analytics.lowStock')}</span>
                  <AlertTriangle
                    className={`w-4 h-4 shrink-0 ${
                      lowStockCount > 0 ? 'text-primary' : 'text-on-surface-variant'
                    }`}
                    aria-hidden="true"
                  />
                </span>
                <p
                  className={`font-display text-headline-md tabular-nums leading-none ${
                    lowStockCount > 0 ? 'text-primary' : 'text-on-surface'
                  }`}
                >
                  {lowStockCount}
                </p>
              </button>
            </div>
          )}
        </section>
      )}

      {/* 4-Tab Switcher */}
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
          {/* Sleek ISBN Auto-Fill Bar */}
          <section
            aria-labelledby="admin-isbn-autofill-label"
            className="bg-surface-container border border-outline-variant rounded-lg p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
          >
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-md bg-primary-container text-primary flex items-center justify-center shrink-0">
                <Sparkles className="w-[18px] h-[18px]" aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-0.5 text-start min-w-0">
                <label
                  id="admin-isbn-autofill-label"
                  htmlFor="admin-isbn-autofill"
                  className="text-title-md text-on-surface font-semibold"
                >
                  {t('admin.isbnAutofillLabel')}
                </label>
                <p className="text-label-sm text-on-surface-variant">
                  {t('admin.isbnAutofillHint')}
                </p>
              </div>
            </div>

            <form
              onSubmit={(event) => {
                event.preventDefault();
                onIsbnLookup?.(event);
              }}
              noValidate
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full md:w-auto md:min-w-[360px]"
            >
              <input
                id="admin-isbn-autofill"
                type="text"
                dir="ltr"
                value={isbnLookup}
                onChange={(e) => onIsbnLookupChange?.(e.target.value)}
                placeholder={t('admin.importIsbnPlaceholder')}
                className={`${inputClass} tabular-nums sm:flex-1`}
              />
              <button
                type="submit"
                disabled={lookingUpIsbn || !String(isbnLookup ?? '').trim()}
                aria-busy={lookingUpIsbn}
                className="px-4 py-2.5 rounded bg-primary hover:bg-primary-hover disabled:opacity-60 disabled:cursor-not-allowed text-on-primary text-label-md inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors duration-120"
              >
                {lookingUpIsbn ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                ) : (
                  <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>{t('admin.isbnAutofillButton')}</span>
              </button>
            </form>
          </section>

          {/* Books Inventory & Unified Create / Edit Workspace */}
          <section
            aria-labelledby="admin-books-heading"
            className="bg-surface-container rounded-lg p-5 sm:p-6 flex flex-col gap-gutter-md"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <h2 id="admin-books-heading" className="text-title-lg text-on-surface text-start">
                  {t('admin.booksHeading')}
                </h2>
                {booksTotalElements > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-surface text-on-surface-variant border border-outline-variant text-label-sm font-semibold tabular-nums">
                    {booksTotalElements}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
                <div className="relative flex-1 sm:w-64 sm:flex-none">
                  <Search
                    className="w-4 h-4 text-on-surface-variant absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={booksSearch}
                    onChange={(event) => onBooksSearchChange?.(event.target.value)}
                    placeholder={t('admin.analytics.searchPlaceholder')}
                    aria-label={t('admin.analytics.searchPlaceholder')}
                    className="w-full ps-9 pe-8 py-2 rounded bg-surface border border-outline-variant text-label-md text-on-surface placeholder:text-on-surface-variant/70 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  {booksSearch && (
                    <button
                      type="button"
                      onClick={() => onBooksSearchChange?.('')}
                      aria-label={t('common.clearAll')}
                      className="w-6 h-6 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant absolute top-1/2 -translate-y-1/2 end-1.5"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => (isBookFormOpen ? handleCancelBookForm() : onToggleBookForm?.())}
                  className={`px-4 py-2 rounded text-label-md inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors duration-120 ${
                    isBookFormOpen
                      ? 'bg-surface border border-outline-variant text-on-surface hover:bg-surface-variant'
                      : 'bg-on-surface hover:bg-primary text-surface'
                  }`}
                >
                  {!isBookFormOpen && <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />}
                  <span>{isBookFormOpen ? t('admin.cancel') : t('admin.addBookButton')}</span>
                </button>
              </div>
            </div>

            {isBookFormOpen && (
              <div
                className={`bg-surface border rounded-lg p-5 flex flex-col gap-5 ${
                  isEditingBook ? 'border-primary/35' : 'border-outline-variant'
                }`}
              >
                <form
                  onSubmit={onBookSubmit}
                  noValidate
                  className="flex flex-col gap-4"
                >
                  <div className="flex items-center gap-2 text-start">
                    {isEditingBook ? (
                      <Pencil className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                    ) : (
                      <Plus className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                    )}
                    <h3 className="text-title-md text-on-surface font-semibold">
                      {isEditingBook ? t('admin.editBookHeading') : t('admin.createBookHeading')}
                    </h3>
                  </div>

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
                      <span>
                        {savingBook
                          ? t('admin.saving')
                          : isEditingBook
                            ? t('admin.updateBook')
                            : t('admin.saveBook')}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCancelBookForm}
                      className="px-4 py-2.5 rounded text-on-surface-variant hover:text-on-surface hover:bg-surface-container text-label-md transition-colors duration-120"
                    >
                      {t('admin.cancel')}
                    </button>
                  </div>
                </form>

                {/* Intertwined Gallery Photos Section (sibling outside book <form> for valid HTML) */}
                <div className="pt-5 border-t border-outline-variant flex flex-col gap-3.5">
                  <div className="flex items-center gap-2 text-start">
                    <ImagePlus className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                    <h4 className="text-title-md text-on-surface font-semibold">
                      {t('admin.imagesHeading')}
                    </h4>
                    {isEditingBook && editingBookImages.length > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant text-label-sm font-semibold tabular-nums">
                        {editingBookImages.length}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-start gap-3.5">
                    {bookForm.coverImageUrl && (
                      <div className="w-16 h-24 rounded overflow-hidden bg-surface-container border border-outline-variant shrink-0">
                        <BookCover
                          src={bookForm.coverImageUrl}
                          title={bookForm.title || ''}
                          language={bookForm.language}
                          placeholderCompact
                        />
                      </div>
                    )}
                    <div className="flex-1 flex flex-col gap-1.5 min-w-0">
                      <label htmlFor="book-form-cover" className="text-label-sm font-semibold text-on-surface text-start">
                        {t('admin.coverUrl')}
                      </label>
                      <input
                        id="book-form-cover"
                        type="url"
                        dir="ltr"
                        placeholder="https://..."
                        value={bookForm.coverImageUrl ?? ''}
                        onChange={(e) => onBookFieldChange?.('coverImageUrl', e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </div>

                  {(editingBookImages.length > 0 || pendingImages.length > 0) ? (
                    <ul className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2.5">
                      {isEditingBook &&
                        editingBookImages.map((img) => (
                          <li
                            key={img.id}
                            className="bg-surface-container/50 border border-outline-variant rounded-md overflow-hidden flex flex-col"
                          >
                            <div className="w-full aspect-[3/4] bg-surface-container overflow-hidden">
                              <img
                                src={img.imageUrl}
                                alt={t(`admin.imageTypes.${img.imageType}`)}
                                loading="lazy"
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="p-2 flex flex-col gap-1.5">
                              <span className="text-label-sm font-semibold text-on-surface truncate text-start">
                                {t(`admin.imageTypes.${img.imageType}`)}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <label className="flex-1 py-1 rounded border border-outline-variant bg-surface text-label-sm font-semibold text-on-surface hover:border-primary hover:text-primary inline-flex items-center justify-center gap-1 cursor-pointer transition-colors duration-120">
                                  <Pencil className="w-3 h-3 shrink-0" aria-hidden="true" />
                                  <span>{t('admin.editBook')}</span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="sr-only"
                                    onChange={(e) => {
                                      const picked = e.target.files?.[0];
                                      if (picked) onReplaceUploadedImage?.(img, picked);
                                      e.target.value = '';
                                    }}
                                  />
                                </label>
                                <button
                                  type="button"
                                  onClick={() => onDeleteImage?.(img.id)}
                                  aria-label={t('admin.deleteImage')}
                                  className="px-2 py-1 rounded border border-outline-variant bg-surface text-label-sm font-semibold text-error hover:bg-primary-container hover:border-error/30 inline-flex items-center justify-center transition-colors duration-120"
                                >
                                  <Trash2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                                </button>
                              </div>
                            </div>
                          </li>
                        ))}

                      {pendingImages.map((item) => (
                        <li
                          key={item.id}
                          className="bg-surface-container/50 border border-primary/60 rounded-md overflow-hidden flex flex-col ring-1 ring-primary/30"
                        >
                          <div className="w-full aspect-[3/4] bg-surface-container overflow-hidden relative">
                            <img
                              src={item.previewUrl}
                              alt={item.file?.name || t('admin.coverPreview')}
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute top-1.5 start-1.5 px-1.5 py-0.5 rounded bg-primary text-white text-[10px] font-semibold leading-none">
                              {t('admin.coverPreview')}
                            </span>
                          </div>
                          <div className="p-2 flex flex-col gap-1.5">
                            <span className="text-label-sm font-semibold text-on-surface truncate text-start">
                              {t(`admin.imageTypes.${item.imageType || 'FRONT'}`)}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <label className="flex-1 py-1 rounded border border-outline-variant bg-surface text-label-sm font-semibold text-on-surface hover:border-primary hover:text-primary inline-flex items-center justify-center gap-1 cursor-pointer transition-colors duration-120">
                                <Pencil className="w-3 h-3 shrink-0" aria-hidden="true" />
                                <span>{t('admin.editBook')}</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="sr-only"
                                  onChange={(e) => {
                                    const picked = e.target.files?.[0];
                                    if (picked) onReplacePendingImage?.(item.id, picked);
                                    e.target.value = '';
                                  }}
                                />
                              </label>
                              <button
                                type="button"
                                onClick={() => onRemovePendingImage?.(item.id)}
                                aria-label={t('admin.cancel')}
                                className="px-2 py-1 rounded border border-outline-variant bg-surface text-label-sm font-semibold text-error hover:bg-primary-container hover:border-error/30 inline-flex items-center justify-center transition-colors duration-120"
                              >
                                <X className="w-3 h-3 shrink-0" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : isEditingBook ? (
                    <p className="text-label-md text-on-surface-variant text-start">
                      {t('admin.noImages')}
                    </p>
                  ) : null}

                  <form
                    onSubmit={onImageUpload}
                    noValidate
                    className={`bg-surface-container/45 border border-outline-variant rounded-md p-3.5 grid grid-cols-1 gap-3 items-end ${
                      isEditingBook ? 'sm:grid-cols-[180px_1fr_auto]' : 'sm:grid-cols-[180px_1fr]'
                    }`}
                  >
                    <div className="flex flex-col gap-1">
                      <label htmlFor="inline-image-type" className="text-label-sm font-semibold text-on-surface text-start">
                        {t('admin.imageType')}
                      </label>
                      <select
                        id="inline-image-type"
                        value={imageForm.imageType ?? 'FRONT'}
                        onChange={(e) => onImageFieldChange?.('imageType', e.target.value)}
                        className={inputClass}
                      >
                        {IMAGE_TYPES.map((type) => (
                          <option key={type} value={type}>
                            {t(`admin.imageTypes.${type}`)}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-col gap-1 min-w-0">
                      <label htmlFor="inline-image-file" className="text-label-sm font-semibold text-on-surface text-start">
                        {t('admin.imageFile')}
                      </label>
                      <input
                        id="inline-image-file"
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const picked = e.target.files?.[0];
                          if (picked) {
                            onAddPendingImage?.(picked, imageForm.imageType ?? 'FRONT');
                          }
                          e.target.value = '';
                        }}
                        className="w-full text-label-sm text-on-surface-variant file:me-3 file:py-2 file:px-3 file:rounded file:border-0 file:bg-surface file:text-label-sm file:font-semibold file:text-on-surface hover:file:bg-surface-variant"
                      />
                    </div>

                    {isEditingBook && (
                      <button
                        type="submit"
                        disabled={uploadingImage || pendingImages.length === 0}
                        aria-busy={uploadingImage}
                        className="px-4 py-2.5 rounded bg-on-surface hover:bg-primary disabled:opacity-60 disabled:cursor-not-allowed text-surface text-label-md inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors duration-120"
                      >
                        {uploadingImage ? (
                          <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                        ) : (
                          <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                        )}
                        <span>
                          {uploadingImage
                            ? t('admin.uploading')
                            : pendingImages.length > 1
                              ? `${t('admin.uploadImage')} (${pendingImages.length})`
                              : t('admin.uploadImage')}
                        </span>
                      </button>
                    )}
                  </form>

                  {!isEditingBook && (
                    <p className="text-label-sm text-on-surface-variant text-start">
                      {t('admin.inlineGallerySaveFirst')}
                    </p>
                  )}
                </div>
              </div>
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
                        const isRowEditing = isEditingBook && String(editingBookId) === String(book.id);
                        return (
                          <tr
                            key={book.id}
                            className={`transition-colors duration-120 ${
                              isRowEditing
                                ? 'bg-primary-container/25'
                                : 'hover:bg-surface-container/50'
                            }`}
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
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => onEditBook?.(book)}
                                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-label-sm font-semibold transition-colors duration-120 ${
                                    isRowEditing
                                      ? 'bg-primary-container text-primary'
                                      : 'text-on-surface hover:bg-surface-container'
                                  }`}
                                >
                                  <Pencil className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  <span>{t('admin.editBook')}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteBook?.(book.id)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-label-sm font-semibold text-error hover:bg-primary-container transition-colors duration-120"
                                >
                                  <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  <span>{t('admin.deleteBook')}</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {booksTotalPages > 1 && (
                  <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-outline-variant bg-surface-container/40">
                    <span className="text-label-sm text-on-surface-variant tabular-nums">
                      {t('admin.analytics.pageStatus', {
                        page: booksPage,
                        total: booksTotalPages,
                        count: booksTotalElements || safeBooks.length,
                      })}
                    </span>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={booksPage <= 1}
                        onClick={() => onBooksPageChange?.(booksPage - 1)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-surface border border-outline-variant hover:border-on-surface text-label-sm text-on-surface disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-120"
                      >
                        <ChevronLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
                        <span>{t('admin.analytics.prev')}</span>
                      </button>

                      <button
                        type="button"
                        disabled={booksPage >= booksTotalPages}
                        onClick={() => onBooksPageChange?.(booksPage + 1)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-surface border border-outline-variant hover:border-on-surface text-label-sm text-on-surface disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-120"
                      >
                        <span>{t('admin.analytics.next')}</span>
                        <ChevronRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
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
      {activeTab === 'requests' && (
        <section
          role="tabpanel"
          aria-labelledby="admin-requests-heading"
          className="bg-surface-container rounded-lg p-5 sm:p-6 flex flex-col gap-gutter-md"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <Inbox className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
            <h2 id="admin-requests-heading" className="text-title-lg text-on-surface text-start">
              {t('admin.requests.heading')}
            </h2>
            {pendingRequestsCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-primary-container text-primary text-label-sm font-semibold tabular-nums">
                {pendingRequestsCount}
              </span>
            )}
          </div>

          {bookRequestsLoading ? (
            <TableSkeleton t={t} />
          ) : safeBookRequests.length === 0 ? (
            <div className="bg-surface border border-outline-variant rounded-lg p-8 text-center text-body-md text-on-surface-variant">
              {t('admin.requests.empty')}
            </div>
          ) : (
            <ul className="flex flex-col gap-3">
              {safeBookRequests.map((req) => {
                const status = req?.status || 'PENDING';
                const langCode = String(req?.language || '').toLowerCase();
                const hasKnownLang = ['fr', 'en', 'ar', 'ma'].includes(langCode);
                const hasIsbn = Boolean(req?.isbn && String(req.isbn).trim());

                return (
                  <li
                    key={req.id}
                    className="bg-surface border border-outline-variant rounded-lg p-4 sm:p-5 flex flex-col gap-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2.5">
                      <div className="flex flex-col gap-0.5 min-w-0 text-start">
                        <h3 className="text-title-md text-on-surface font-semibold break-words">
                          {req.title}
                        </h3>
                        {req.author && (
                          <p className="text-body-md text-on-surface-variant break-words">
                            {req.author}
                          </p>
                        )}
                      </div>

                      <span
                        className={`px-2.5 py-0.5 rounded-full text-label-sm font-semibold whitespace-nowrap shrink-0 ${getRequestStatusBadgeClass(
                          status,
                        )}`}
                      >
                        {t(`admin.requests.status.${status}`)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-label-sm text-on-surface-variant">
                      {hasIsbn && (
                        <span className="tabular-nums text-on-surface font-medium" dir="ltr">
                          {req.isbn}
                        </span>
                      )}
                      {req.language && (
                        <span className="px-2 py-0.5 rounded bg-surface-container text-on-surface font-semibold">
                          {hasKnownLang ? t(`language.${langCode}`) : req.language}
                        </span>
                      )}
                      {req.email && (
                        <a
                          href={`mailto:${req.email}`}
                          dir="ltr"
                          className="hover:text-primary underline-offset-2 hover:underline"
                        >
                          {req.email}
                        </a>
                      )}
                      {req.createdAt && (
                        <span className="tabular-nums">{formatOrderDate(req.createdAt)}</span>
                      )}
                    </div>

                    {req.notes && (
                      <p className="bg-surface-container/65 rounded-md px-3.5 py-2.5 text-body-md text-on-surface-variant text-start whitespace-pre-line break-words">
                        {req.notes}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-outline-variant">
                      {hasIsbn && (
                        <button
                          type="button"
                          onClick={() => onImportFromRequest?.(req)}
                          className="min-h-[44px] sm:min-h-[34px] px-3.5 py-1.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-label-sm font-semibold inline-flex items-center gap-1.5 transition-colors duration-120 whitespace-nowrap"
                        >
                          <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{t('admin.requests.importIsbn')}</span>
                        </button>
                      )}

                      {status !== 'IMPORTED' && (
                        <button
                          type="button"
                          onClick={() => onUpdateRequestStatus?.(req.id, 'IMPORTED')}
                          className="min-h-[44px] sm:min-h-[34px] px-3.5 py-1.5 rounded bg-secondary-container hover:bg-secondary hover:text-on-secondary text-on-secondary-container text-label-sm font-semibold inline-flex items-center gap-1.5 transition-colors duration-120 whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{t('admin.requests.markImported')}</span>
                        </button>
                      )}

                      {status !== 'REJECTED' && (
                        <button
                          type="button"
                          onClick={() => onUpdateRequestStatus?.(req.id, 'REJECTED')}
                          className="min-h-[44px] sm:min-h-[34px] px-3.5 py-1.5 rounded border border-outline-variant hover:bg-primary-container hover:border-error/30 text-error text-label-sm font-semibold inline-flex items-center gap-1.5 transition-colors duration-120 whitespace-nowrap"
                        >
                          <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{t('admin.requests.reject')}</span>
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
      {activeTab === 'alerts' && (
        <section
          aria-labelledby="admin-alerts-heading"
          className="bg-surface border border-outline-variant rounded-lg p-5 sm:p-6 flex flex-col gap-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-error shrink-0" aria-hidden="true" />
              <h2
                id="admin-alerts-heading"
                className="font-display text-headline-sm text-on-surface text-start"
              >
                {t('admin.analytics.lowStockAlerts')}
              </h2>
              {filteredLowStockBooks.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-primary-container text-primary text-label-sm font-semibold tabular-nums">
                  {filteredLowStockBooks.length}
                </span>
              )}
            </div>

            {lowStockBooks.length > 0 && (
              <div className="relative w-full sm:w-72">
                <Search
                  className="w-4 h-4 text-on-surface-variant absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={alertSearch}
                  onChange={(event) => {
                    setAlertSearch(event.target.value);
                    setAlertPage(1);
                  }}
                  placeholder={t('admin.analytics.searchPlaceholder')}
                  aria-label={t('admin.analytics.searchPlaceholder')}
                  className="w-full ps-9 pe-8 py-2 rounded bg-surface border border-outline-variant text-label-md text-on-surface placeholder:text-on-surface-variant/70 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
                {alertSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setAlertSearch('');
                      setAlertPage(1);
                    }}
                    aria-label={t('common.clearAll')}
                    className="w-6 h-6 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant absolute top-1/2 -translate-y-1/2 end-1.5"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}
          </div>

          {analyticsLoading ? (
            <div className="flex flex-col gap-2 animate-pulse" aria-busy="true">
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="h-16 rounded-md bg-surface-container" />
              ))}
            </div>
          ) : lowStockBooks.length === 0 ? (
            <div className="bg-surface-container rounded-lg p-8 flex flex-col items-center gap-2 text-center">
              <CheckCircle2 className="w-8 h-8 text-secondary" aria-hidden="true" />
              <p className="text-body-md text-on-surface-variant">
                {t('admin.analytics.noLowStock')}
              </p>
            </div>
          ) : filteredLowStockBooks.length === 0 ? (
            <div className="bg-surface-container rounded-lg p-8 flex flex-col items-center gap-2 text-center">
              <Search className="w-7 h-7 text-on-surface-variant" aria-hidden="true" />
              <p className="text-body-md text-on-surface-variant">
                {t('admin.analytics.noSearchMatches')}
              </p>
            </div>
          ) : (
            <>
              <ul className="flex flex-col gap-2">
                {pagedLowStockBooks.map((book) => {
                  const stock = Number(book.stockQuantity ?? book.stock ?? 0);
                  const draftQty =
                    restockValues[book.id] !== undefined ? restockValues[book.id] : '10';
                  const isCritical = stock <= 3;

                  return (
                    <li
                      key={book.id}
                      className="bg-surface-container rounded-md p-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="w-9 h-12 rounded-xs overflow-hidden bg-surface shrink-0">
                          <BookCover
                            src={book.coverImageUrl}
                            title={book.title}
                            placeholderCompact
                          />
                        </div>
                        <div className="flex flex-col gap-0.5 min-w-0 text-start">
                          <span className="text-label-md text-on-surface line-clamp-1">
                            {book.title}
                          </span>
                          {book.isbn13 && (
                            <span
                              className="text-label-sm text-on-surface-variant tabular-nums"
                              dir="ltr"
                            >
                              {book.isbn13}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <span
                          className={`px-2 py-0.5 rounded-full text-label-sm font-semibold tabular-nums whitespace-nowrap ${
                            isCritical
                              ? 'bg-primary-container text-primary'
                              : 'bg-[#FEF3C7] text-warning'
                          }`}
                        >
                          {stock}
                        </span>

                        <input
                          type="number"
                          min="1"
                          max="9999"
                          dir="ltr"
                          value={draftQty}
                          aria-label={t('admin.analytics.restockQty')}
                          onChange={(event) =>
                            setRestockValues((prev) => ({
                              ...prev,
                              [book.id]: event.target.value,
                            }))
                          }
                          className="w-20 px-2.5 py-1.5 rounded bg-surface border border-outline-variant text-label-md text-on-surface tabular-nums focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                        />

                        <button
                          type="button"
                          onClick={() => {
                            const parsed = Number.parseInt(draftQty, 10);
                            if (Number.isFinite(parsed) && parsed > 0) {
                              onQuickRestock?.(book.id, parsed);
                            }
                          }}
                          className="px-3.5 py-1.5 rounded bg-on-surface hover:bg-on-surface/90 text-surface text-label-sm font-semibold whitespace-nowrap transition-colors duration-120"
                        >
                          {t('admin.analytics.restock')}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {totalAlertPages > 1 && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-outline-variant">
                  <span className="text-label-sm text-on-surface-variant tabular-nums">
                    {t('admin.analytics.pageStatus', {
                      page: safeAlertPage,
                      total: totalAlertPages,
                      count: filteredLowStockBooks.length,
                    })}
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={safeAlertPage <= 1}
                      onClick={() => setAlertPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-surface border border-outline-variant hover:border-on-surface text-label-sm text-on-surface disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-120"
                    >
                      <ChevronLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
                      <span>{t('admin.analytics.prev')}</span>
                    </button>

                    <button
                      type="button"
                      disabled={safeAlertPage >= totalAlertPages}
                      onClick={() => setAlertPage((p) => Math.min(totalAlertPages, p + 1))}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-surface border border-outline-variant hover:border-on-surface text-label-sm text-on-surface disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-120"
                    >
                      <span>{t('admin.analytics.next')}</span>
                      <ChevronRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}
