import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Bell,
  BookOpen,
  CheckCircle2,
  Download,
  FileText,
  Globe,
  Heart,
  Library,
  Loader2,
  LogOut,
  MapPin,
  Moon,
  Package,
  Plus,
  Settings,
  ShoppingCart,
  Sun,
  Trash2,
  User,
} from 'lucide-react';
import BookCover from './BookCover.jsx';
import ReadingListsPanel from './ReadingListsPanel.jsx';
import { formatMad, getBookPath, joinAuthors } from '../lib/format.js';

const PREFERRED_LANGUAGES = [
  { code: 'FR', labelKey: 'language.fr' },
  { code: 'EN', labelKey: 'language.en' },
  { code: 'AR', labelKey: 'language.ar' },
  { code: 'MA', labelKey: 'language.ma' },
];

function getInitials(fullName, email) {
  const source = (fullName || email || '?').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function getCityName(entry) {
  return typeof entry === 'string' ? entry : entry?.city ?? '';
}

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

function PanelSkeleton({ t }) {
  return (
    <div
      className="flex flex-col gap-3 animate-pulse"
      aria-busy="true"
      aria-label={t('common.loading')}
    >
      <div className="h-24 rounded-lg bg-surface-container" />
      <div className="h-24 rounded-lg bg-surface-container" />
    </div>
  );
}

function InlineError({ message, t }) {
  return (
    <div
      role="alert"
      className="bg-primary-container border border-error/25 text-on-primary-container rounded-md p-3.5 flex items-start gap-2.5"
    >
      <AlertCircle className="w-[18px] h-[18px] text-error shrink-0 mt-0.5" aria-hidden="true" />
      <div className="flex flex-col gap-0.5 text-start min-w-0">
        <span className="text-label-md font-semibold">{t('common.somethingWentWrong')}</span>
        <span className="text-body-md break-words">{message}</span>
      </div>
    </div>
  );
}

export default function AccountView({
  user = null,
  activeTab = 'profile',
  onTabChange,
  profileForm = {},
  onProfileFieldChange,
  onProfileSubmit,
  profileSaving = false,
  profileSuccess = null,
  profileError = null,
  orders = [],
  ordersLoading = false,
  ordersError = null,
  wishlist = [],
  wishlistLoading = false,
  wishlistError = null,
  onRemoveWishlist,
  onAddWishlistToCart,
  onExportFavorites,
  exportingFormat = null,
  exportError = null,
  lists = [],
  listsLoading = false,
  listsError = null,
  listsCreating = false,
  listsExportingId = null,
  onCreateList,
  onDeleteList,
  onRemoveBookFromList,
  onExportList,
  addresses = [],
  addressesLoading = false,
  addressesError = null,
  addressForm = {},
  showAddressForm = false,
  onToggleAddressForm,
  onAddressFieldChange,
  onAddressSubmit,
  addressSaving = false,
  onSetDefaultAddress,
  onDeleteAddress,
  cities = [],
  notifications = [],
  unreadCount = 0,
  notifLoading = false,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  theme = 'light',
  onThemeChange,
  locale = 'en',
  languages = [],
  onLocaleChange,
  onLogout,
  t,
}) {
  const [notifFilter, setNotifFilter] = useState('all');
  const safeOrders = Array.isArray(orders) ? orders : [];
  const safeWishlist = Array.isArray(wishlist) ? wishlist : [];
  const safeLists = Array.isArray(lists) ? lists : [];
  const safeAddresses = Array.isArray(addresses) ? addresses : [];
  const safeCities = Array.isArray(cities) ? cities : [];
  const safeNotifications = Array.isArray(notifications) ? notifications : [];
  const visibleNotifications =
    notifFilter === 'unread'
      ? safeNotifications.filter((item) => !item.read && !item.isRead)
      : safeNotifications;

  const tabs = [
    { key: 'profile', label: t('account.profileTab'), icon: User, count: null },
    { key: 'orders', label: t('account.ordersTab'), icon: Package, count: safeOrders.length || null },
    { key: 'wishlist', label: t('account.wishlistTab'), icon: Heart, count: safeWishlist.length || null },
    { key: 'lists', label: t('account.listsTab'), icon: Library, count: safeLists.length || null },
    { key: 'addresses', label: t('account.addressesTab'), icon: MapPin, count: safeAddresses.length || null },
    { key: 'notifications', label: t('account.notificationsTab'), icon: Bell, count: unreadCount || null },
    { key: 'preferences', label: t('account.preferencesTab'), icon: Settings, count: null },
  ];

  const inputClass =
    'w-full px-3.5 py-2.5 rounded bg-surface border border-outline-variant text-body-md text-on-surface placeholder:text-on-surface-variant/70 text-start transition-colors duration-120 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary';

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Account Summary Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-outline-variant">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-full bg-primary text-on-primary flex items-center justify-center font-display text-title-lg font-bold shrink-0">
            {getInitials(user?.fullName, user?.email)}
          </div>
          <div className="flex flex-col min-w-0 text-start">
            <h1 className="font-display text-headline-md text-on-surface truncate">
              {user?.fullName || user?.email || t('account.profileTab')}
            </h1>
            <p className="text-body-md text-on-surface-variant truncate">
              <span dir="ltr">{user?.email || ''}</span>
              {user?.city ? ` • ${user.city}` : ''}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-2 px-4 py-2 rounded bg-surface-container hover:bg-primary-container hover:text-error text-on-surface text-label-md self-start sm:self-auto transition-colors duration-120 shrink-0"
        >
          <LogOut className="w-4 h-4 rtl-flip" aria-hidden="true" />
          <span>{t('account.signOut')}</span>
        </button>
      </div>

      {/* 12-Col Account Dashboard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
        {/* Sidebar / Tabs */}
        <aside className="lg:col-span-3 bg-surface-container rounded-lg p-3">
          <div
            role="tablist"
            aria-label={t('account.navLabel')}
            className="flex lg:flex-col gap-1 overflow-x-auto no-scrollbar"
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
                  className={`px-3.5 py-2.5 rounded text-label-md text-start inline-flex items-center justify-between gap-2.5 whitespace-nowrap transition-colors duration-120 shrink-0 lg:shrink lg:w-full ${
                    active
                      ? 'bg-on-surface text-surface'
                      : 'text-on-surface-variant hover:bg-surface hover:text-on-surface'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </span>
                  {tab.count !== null && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-label-sm leading-none tabular-nums ${
                        active
                          ? 'bg-surface/20 text-surface'
                          : 'bg-surface text-on-surface-variant'
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="hidden lg:block my-2 border-t border-outline-variant" />
          <button
            type="button"
            onClick={onLogout}
            className="hidden lg:inline-flex w-full px-3.5 py-2.5 rounded text-label-md text-error hover:bg-primary-container items-center gap-2.5 text-start transition-colors duration-120"
          >
            <LogOut className="w-[18px] h-[18px] shrink-0 rtl-flip" aria-hidden="true" />
            <span>{t('account.signOut')}</span>
          </button>
        </aside>

        {/* Active Tab Panel */}
        <div className="lg:col-span-9 min-w-0">
          {/* PROFILE TAB */}
          {activeTab === 'profile' && (
            <section
              role="tabpanel"
              aria-labelledby="account-profile-heading"
              className="bg-surface-container rounded-lg p-5 sm:p-6 flex flex-col gap-gutter-md"
            >
              <h2 id="account-profile-heading" className="text-title-lg text-on-surface text-start">
                {t('account.profileHeading')}
              </h2>

              {profileSuccess && (
                <div
                  role="status"
                  className="bg-secondary-container border border-secondary/25 text-on-secondary-container rounded-md p-3.5 flex items-center gap-2.5"
                >
                  <CheckCircle2 className="w-[18px] h-[18px] text-secondary shrink-0" aria-hidden="true" />
                  <span className="text-body-md">{profileSuccess}</span>
                </div>
              )}

              {profileError && <InlineError message={profileError} t={t} />}

              <form onSubmit={onProfileSubmit} noValidate className="flex flex-col gap-gutter-md">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="profile-full-name" className="text-label-md text-on-surface text-start">
                      {t('account.fullName')}
                    </label>
                    <input
                      id="profile-full-name"
                      type="text"
                      value={profileForm.fullName ?? ''}
                      onChange={(e) => onProfileFieldChange?.('fullName', e.target.value)}
                      className={inputClass}
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="profile-email" className="text-label-md text-on-surface text-start">
                      {t('account.email')}
                    </label>
                    <input
                      id="profile-email"
                      type="email"
                      dir="ltr"
                      value={user?.email ?? ''}
                      readOnly
                      disabled
                      className="w-full px-3.5 py-2.5 rounded bg-surface-variant/60 border border-outline-variant text-body-md text-on-surface-variant text-start cursor-not-allowed"
                    />
                    <span className="text-label-sm text-on-surface-variant text-start">
                      {t('account.emailReadOnly')}
                    </span>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="profile-phone" className="text-label-md text-on-surface text-start">
                      {t('account.phone')}
                    </label>
                    <input
                      id="profile-phone"
                      type="tel"
                      dir="ltr"
                      value={profileForm.phone ?? ''}
                      onChange={(e) => onProfileFieldChange?.('phone', e.target.value)}
                      placeholder="+212 6 00 00 00 00"
                      className={`${inputClass} tabular-nums`}
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="profile-city" className="text-label-md text-on-surface text-start">
                      {t('checkout.city')}
                    </label>
                    <input
                      id="profile-city"
                      type="text"
                      list="account-city-options"
                      value={profileForm.city ?? ''}
                      onChange={(e) => onProfileFieldChange?.('city', e.target.value)}
                      className={inputClass}
                    />
                    <datalist id="account-city-options">
                      {safeCities.map((entry) => {
                        const name = getCityName(entry);
                        return name ? <option key={name} value={name} /> : null;
                      })}
                    </datalist>
                  </div>

                  <div className="flex flex-col gap-1.5 sm:col-span-2">
                    <label
                      htmlFor="profile-preferred-language"
                      className="text-label-md text-on-surface text-start"
                    >
                      {t('account.preferredLanguage')}
                    </label>
                    <select
                      id="profile-preferred-language"
                      value={profileForm.preferredLanguage ?? ''}
                      onChange={(e) =>
                        onProfileFieldChange?.('preferredLanguage', e.target.value)
                      }
                      className={inputClass}
                    >
                      <option value="">—</option>
                      {PREFERRED_LANGUAGES.map((lang) => (
                        <option key={lang.code} value={lang.code}>
                          {`${t(lang.labelKey)} (${lang.code})`}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={profileSaving}
                  aria-busy={profileSaving}
                  className="px-5 py-2.5 rounded bg-primary hover:bg-primary-hover disabled:opacity-65 disabled:cursor-not-allowed text-on-primary text-label-md inline-flex items-center justify-center gap-2 self-start transition-colors duration-120"
                >
                  {profileSaving && (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                  )}
                  <span>
                    {profileSaving ? t('account.savingProfile') : t('account.saveProfile')}
                  </span>
                </button>
              </form>
            </section>
          )}

          {/* ORDERS TAB */}
          {activeTab === 'orders' && (
            <section
              role="tabpanel"
              aria-labelledby="account-orders-heading"
              className="flex flex-col gap-gutter-md"
            >
              <h2 id="account-orders-heading" className="text-title-lg text-on-surface text-start">
                {t('account.ordersHeading')}
              </h2>

              {ordersError && <InlineError message={ordersError} t={t} />}

              {ordersLoading ? (
                <PanelSkeleton t={t} />
              ) : safeOrders.length === 0 ? (
                <div className="bg-surface-container rounded-lg p-8 flex flex-col items-center text-center gap-3">
                  <span className="w-12 h-12 rounded-full bg-surface flex items-center justify-center text-on-surface-variant">
                    <Package className="w-6 h-6" aria-hidden="true" />
                  </span>
                  <h3 className="text-title-lg text-on-surface">{t('account.ordersEmptyTitle')}</h3>
                  <p className="text-body-md text-on-surface-variant max-w-md">
                    {t('account.ordersEmptyDescription')}
                  </p>
                  <Link
                    to="/catalog"
                    className="mt-1 px-5 py-2.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-label-md transition-colors duration-120"
                  >
                    {t('common.browseCatalog')}
                  </Link>
                </div>
              ) : (
                <ul className="flex flex-col gap-3">
                  {safeOrders.map((order) => {
                    const paymentLabel =
                      order.paymentMethod === 'CMI'
                        ? t('orders.paymentCMI')
                        : t('orders.paymentCOD');
                    return (
                      <li
                        key={order.id ?? order.orderNumber}
                        className="bg-surface-container rounded-lg p-5 flex flex-col gap-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-outline-variant">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="text-title-md text-on-surface tabular-nums font-semibold">
                              <span dir="ltr">{order.orderNumber}</span>
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-label-sm font-semibold ${getStatusBadgeClass(
                                order.status
                              )}`}
                            >
                              {t(`orders.status.${order.status}`)}
                            </span>
                          </div>
                          <span className="text-body-md text-on-surface-variant tabular-nums">
                            {formatOrderDate(order.createdAt)} • {paymentLabel}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="text-start">
                            <p className="text-body-md text-on-surface-variant tabular-nums">
                              {order.shippingCity}
                              {Array.isArray(order.items) && order.items.length > 0
                                ? ` • ${order.items.length} ${t('orders.itemsCount')}`
                                : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <span
                              className="text-title-md text-on-surface tabular-nums font-semibold"
                              dir="ltr"
                            >
                              {formatMad(order.totalMad)}
                            </span>
                            <Link
                              to={`/orders/${encodeURIComponent(order.orderNumber)}`}
                              className="px-3.5 py-1.5 rounded bg-surface border border-outline-variant hover:border-primary hover:text-primary text-on-surface text-label-sm font-semibold transition-colors duration-120 whitespace-nowrap"
                            >
                              {t('orders.trackOrder')}
                            </Link>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}

          {/* WISHLIST TAB */}
          {activeTab === 'wishlist' && (
            <section
              role="tabpanel"
              aria-labelledby="account-wishlist-heading"
              className="flex flex-col gap-gutter-md"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id="account-wishlist-heading" className="text-title-lg text-on-surface text-start">
                  {t('account.wishlistHeading')}
                </h2>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onExportFavorites?.('csv')}
                    disabled={safeWishlist.length === 0 || Boolean(exportingFormat)}
                    aria-busy={exportingFormat === 'csv'}
                    className="px-3.5 py-2 rounded bg-on-surface hover:bg-on-surface/90 disabled:opacity-50 disabled:cursor-not-allowed text-surface text-label-md inline-flex items-center gap-1.5 transition-colors duration-120 whitespace-nowrap"
                  >
                    {exportingFormat === 'csv' ? (
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                    ) : (
                      <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                    )}
                    <span>{t('account.exportCsv')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onExportFavorites?.('pdf')}
                    disabled={safeWishlist.length === 0 || Boolean(exportingFormat)}
                    aria-busy={exportingFormat === 'pdf'}
                    className="px-3.5 py-2 rounded bg-surface border border-primary hover:bg-primary-container disabled:opacity-50 disabled:cursor-not-allowed text-primary text-label-md inline-flex items-center gap-1.5 transition-colors duration-120 whitespace-nowrap"
                  >
                    {exportingFormat === 'pdf' ? (
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                    ) : (
                      <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                    )}
                    <span>{t('account.exportPdf')}</span>
                  </button>
                </div>
              </div>

              {exportError && <InlineError message={exportError} t={t} />}
              {wishlistError && <InlineError message={wishlistError} t={t} />}

              {wishlistLoading ? (
                <PanelSkeleton t={t} />
              ) : safeWishlist.length === 0 ? (
                <div className="bg-surface-container rounded-lg p-8 flex flex-col items-center text-center gap-3">
                  <span className="w-12 h-12 rounded-full bg-surface flex items-center justify-center text-on-surface-variant">
                    <Heart className="w-6 h-6" aria-hidden="true" />
                  </span>
                  <h3 className="text-title-lg text-on-surface">
                    {t('account.wishlistEmptyTitle')}
                  </h3>
                  <p className="text-body-md text-on-surface-variant max-w-md">
                    {t('account.wishlistEmptyDescription')}
                  </p>
                  <Link
                    to="/catalog"
                    className="mt-1 px-5 py-2.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-label-md transition-colors duration-120"
                  >
                    {t('common.browseCatalog')}
                  </Link>
                </div>
              ) : (
                <div className="bg-surface-container rounded-lg p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
                  {safeWishlist.map((book) => {
                    const bookId = book.bookId ?? book.id;
                    const bookHref = getBookPath(book);
                    const authorText = joinAuthors(book.authors, t('common.unknownAuthor'));
                    const inStock = book.inStock !== false;

                    return (
                      <article
                        key={bookId}
                        className="bg-surface rounded-md p-3.5 flex flex-col justify-between gap-3"
                      >
                        <div className="flex flex-col gap-2.5">
                          <Link
                            to={bookHref}
                            className="w-full aspect-[3/4] rounded-sm overflow-hidden bg-surface-container block"
                          >
                            <BookCover
                              src={book.coverImageUrl}
                              title={book.title}
                              author={authorText}
                              language={book.language}
                            />
                          </Link>
                          <div className="flex flex-col gap-1 text-start">
                            <Link
                              to={bookHref}
                              className="text-title-md text-on-surface hover:text-primary line-clamp-2 transition-colors duration-120"
                            >
                              {book.title}
                            </Link>
                            <p className="text-body-md text-on-surface-variant line-clamp-1">
                              {authorText}
                            </p>
                            <div className="flex items-center justify-between gap-2 pt-0.5">
                              <span
                                className="text-label-lg text-on-surface font-semibold tabular-nums"
                                dir="ltr"
                              >
                                {formatMad(book.priceMad)}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 text-label-sm ${
                                  inStock ? 'text-secondary' : 'text-error'
                                }`}
                              >
                                <span
                                  className={`w-2 h-2 rounded-full ${
                                    inStock ? 'bg-secondary' : 'bg-error'
                                  }`}
                                  aria-hidden="true"
                                />
                                <span>{inStock ? t('common.inStock') : t('common.outOfStock')}</span>
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onAddWishlistToCart?.(book)}
                            disabled={!inStock}
                            className="flex-1 py-2 px-3 rounded bg-primary hover:bg-primary-hover disabled:opacity-50 disabled:cursor-not-allowed text-on-primary text-label-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors duration-120"
                          >
                            <ShoppingCart className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>{t('account.addToCart')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveWishlist?.(bookId)}
                            aria-label={t('account.removeFromWishlist')}
                            className="p-2 rounded border border-outline-variant text-on-surface-variant hover:text-error hover:bg-primary-container transition-colors duration-120 shrink-0"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* READING LISTS TAB */}
          {activeTab === 'lists' && (
            <ReadingListsPanel
              lists={safeLists}
              loading={listsLoading}
              error={listsError}
              creating={listsCreating}
              exportingId={listsExportingId}
              onCreateList={onCreateList}
              onDeleteList={onDeleteList}
              onRemoveBook={onRemoveBookFromList}
              onExportList={onExportList}
              t={t}
            />
          )}

          {/* ADDRESSES TAB */}
          {activeTab === 'addresses' && (
            <section
              role="tabpanel"
              aria-labelledby="account-addresses-heading"
              className="flex flex-col gap-gutter-md"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2
                  id="account-addresses-heading"
                  className="text-title-lg text-on-surface text-start"
                >
                  {t('account.addressesHeading')}
                </h2>
                <button
                  type="button"
                  onClick={onToggleAddressForm}
                  className={`px-4 py-2 rounded text-label-md inline-flex items-center gap-1.5 transition-colors duration-120 ${
                    showAddressForm
                      ? 'bg-surface border border-outline-variant text-on-surface hover:bg-surface-container'
                      : 'bg-primary hover:bg-primary-hover text-on-primary'
                  }`}
                >
                  {!showAddressForm && <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />}
                  <span>{showAddressForm ? t('common.close') : t('account.addAddress')}</span>
                </button>
              </div>

              {addressesError && <InlineError message={addressesError} t={t} />}

              {showAddressForm && (
                <form
                  onSubmit={onAddressSubmit}
                  noValidate
                  className="bg-surface border border-outline-variant rounded-lg p-5 flex flex-col gap-3.5"
                >
                  <h3 className="text-title-md text-on-surface text-start">
                    {t('account.newAddressTitle')}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="addr-label" className="text-label-md text-on-surface text-start">
                        {t('account.addressLabelField')}
                      </label>
                      <input
                        id="addr-label"
                        type="text"
                        value={addressForm.label ?? ''}
                        onChange={(e) => onAddressFieldChange?.('label', e.target.value)}
                        placeholder={t('account.addressLabelPlaceholder')}
                        className={inputClass}
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="addr-recipient" className="text-label-md text-on-surface text-start">
                        {t('account.recipientName')}
                      </label>
                      <input
                        id="addr-recipient"
                        type="text"
                        value={addressForm.recipientName ?? ''}
                        onChange={(e) => onAddressFieldChange?.('recipientName', e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="addr-phone" className="text-label-md text-on-surface text-start">
                        {t('account.addressPhone')}
                      </label>
                      <input
                        id="addr-phone"
                        type="tel"
                        dir="ltr"
                        value={addressForm.phone ?? ''}
                        onChange={(e) => onAddressFieldChange?.('phone', e.target.value)}
                        placeholder="+212 6 00 00 00 00"
                        className={`${inputClass} tabular-nums`}
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="addr-city" className="text-label-md text-on-surface text-start">
                        {t('checkout.city')}
                      </label>
                      <select
                        id="addr-city"
                        value={addressForm.city ?? ''}
                        onChange={(e) => onAddressFieldChange?.('city', e.target.value)}
                        className={inputClass}
                      >
                        <option value="">—</option>
                        {safeCities.map((entry) => {
                          const name = getCityName(entry);
                          return name ? (
                            <option key={name} value={name}>
                              {name}
                            </option>
                          ) : null;
                        })}
                      </select>
                    </div>
                    <div className="flex flex-col gap-1.5 sm:col-span-2">
                      <label htmlFor="addr-line" className="text-label-md text-on-surface text-start">
                        {t('account.addressLine')}
                      </label>
                      <textarea
                        id="addr-line"
                        rows={2}
                        value={addressForm.addressLine ?? ''}
                        onChange={(e) => onAddressFieldChange?.('addressLine', e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <label className="inline-flex items-center gap-2 text-body-md text-on-surface cursor-pointer self-start">
                    <input
                      type="checkbox"
                      checked={Boolean(addressForm.isDefault)}
                      onChange={(e) => onAddressFieldChange?.('isDefault', e.target.checked)}
                      className="w-4 h-4 rounded accent-primary"
                    />
                    <span>{t('account.setAsDefault')}</span>
                  </label>

                  <div className="flex items-center gap-2.5 pt-1">
                    <button
                      type="submit"
                      disabled={addressSaving}
                      aria-busy={addressSaving}
                      className="px-5 py-2 rounded bg-primary hover:bg-primary-hover disabled:opacity-65 disabled:cursor-not-allowed text-on-primary text-label-md inline-flex items-center gap-2 transition-colors duration-120"
                    >
                      {addressSaving && (
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                      )}
                      <span>{t('account.saveAddress')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={onToggleAddressForm}
                      className="px-4 py-2 rounded text-on-surface-variant hover:text-on-surface hover:bg-surface-container text-label-md transition-colors duration-120"
                    >
                      {t('common.close')}
                    </button>
                  </div>
                </form>
              )}

              {addressesLoading ? (
                <PanelSkeleton t={t} />
              ) : safeAddresses.length === 0 ? (
                <div className="bg-surface-container rounded-lg p-8 flex flex-col items-center text-center gap-3">
                  <span className="w-12 h-12 rounded-full bg-surface flex items-center justify-center text-on-surface-variant">
                    <MapPin className="w-6 h-6" aria-hidden="true" />
                  </span>
                  <h3 className="text-title-lg text-on-surface">
                    {t('account.addressesEmptyTitle')}
                  </h3>
                  <p className="text-body-md text-on-surface-variant max-w-md">
                    {t('account.addressesEmptyDescription')}
                  </p>
                </div>
              ) : (
                <ul className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                  {safeAddresses.map((addr) => (
                    <li
                      key={addr.id}
                      className="bg-surface-container rounded-lg p-5 flex flex-col justify-between gap-3 text-start"
                    >
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-title-md text-on-surface truncate">
                            {addr.label || addr.city}
                          </span>
                          {addr.isDefault && (
                            <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-label-sm font-semibold shrink-0">
                              {t('account.defaultBadge')}
                            </span>
                          )}
                        </div>
                        {addr.recipientName && (
                          <p className="text-body-md text-on-surface">{addr.recipientName}</p>
                        )}
                        {addr.phone && (
                          <p className="text-label-sm text-on-surface-variant tabular-nums" dir="ltr">
                            {addr.phone}
                          </p>
                        )}
                        <p className="text-body-md text-on-surface-variant break-words">
                          {addr.addressLine}
                        </p>
                        <p className="text-label-md text-on-surface">{addr.city}</p>
                      </div>

                      <div className="flex items-center gap-4 pt-2 border-t border-outline-variant">
                        {!addr.isDefault && (
                          <button
                            type="button"
                            onClick={() => onSetDefaultAddress?.(addr.id)}
                            className="text-label-sm font-semibold text-primary hover:underline"
                          >
                            {t('account.setAsDefault')}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteAddress?.(addr.id)}
                          className="text-label-sm font-semibold text-error hover:underline"
                        >
                          {t('account.deleteAddress')}
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {activeTab === 'notifications' && (
            <section
              aria-labelledby="account-notifications-heading"
              className="flex flex-col gap-5 fade-in-fast"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <h2
                    id="account-notifications-heading"
                    className="font-display text-headline-sm text-on-surface text-start"
                  >
                    {t('notifications.heading')}
                  </h2>
                  {unreadCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-primary text-white text-label-sm font-semibold tabular-nums">
                      {unreadCount}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex rounded-lg bg-surface-container p-1 gap-1">
                    <button
                      type="button"
                      onClick={() => setNotifFilter('all')}
                      className={`px-3 py-1 rounded-md text-label-sm font-medium transition-colors duration-120 ${
                        notifFilter === 'all'
                          ? 'bg-surface text-on-surface shadow-sm'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {t('account.filterAll')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setNotifFilter('unread')}
                      className={`px-3 py-1 rounded-md text-label-sm font-medium transition-colors duration-120 ${
                        notifFilter === 'unread'
                          ? 'bg-surface text-on-surface shadow-sm'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {t('account.filterUnread')}
                    </button>
                  </div>

                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() => onMarkAllNotificationsRead?.()}
                      className="text-label-sm font-semibold text-primary hover:underline px-2 py-1"
                    >
                      {t('notifications.markAllRead')}
                    </button>
                  )}
                </div>
              </div>

              {notifLoading ? (
                <PanelSkeleton t={t} />
              ) : visibleNotifications.length === 0 ? (
                <div className="bg-surface-container rounded-lg p-8 flex flex-col items-center gap-2 text-center">
                  <Bell className="w-8 h-8 text-on-surface-variant" aria-hidden="true" />
                  <p className="text-body-md text-on-surface-variant">
                    {notifFilter === 'unread'
                      ? t('account.noUnread')
                      : t('notifications.empty')}
                  </p>
                </div>
              ) : (
                <ul className="flex flex-col gap-2.5">
                  {visibleNotifications.map((item) => {
                    const isUnread = !item.read && !item.isRead;
                    const body = (
                      <div className="flex items-start justify-between gap-3 w-full">
                        <div className="flex items-start gap-2.5 min-w-0 text-start">
                          <span
                            className={`w-2 h-2 rounded-full mt-2 shrink-0 ${
                              isUnread ? 'bg-primary' : 'bg-transparent'
                            }`}
                            aria-hidden="true"
                          />
                          <div className="flex flex-col gap-0.5 min-w-0">
                            <p className="text-label-lg text-on-surface font-semibold">
                              {item.title}
                            </p>
                            {item.message && (
                              <p className="text-body-md text-on-surface-variant leading-relaxed">
                                {item.message}
                              </p>
                            )}
                          </div>
                        </div>
                        {item.createdAt && (
                          <span className="text-label-sm text-on-surface-variant whitespace-nowrap shrink-0">
                            {formatOrderDate(item.createdAt)}
                          </span>
                        )}
                      </div>
                    );

                    return (
                      <li
                        key={item.id}
                        className={`rounded-lg p-4 transition-colors duration-120 ${
                          isUnread
                            ? 'bg-primary-container/35 border border-primary/20'
                            : 'bg-surface-container border border-transparent'
                        }`}
                      >
                        {item.linkUrl ? (
                          <Link
                            to={item.linkUrl}
                            onClick={() => isUnread && onMarkNotificationRead?.(item.id)}
                            className="block"
                          >
                            {body}
                          </Link>
                        ) : (
                          <button
                            type="button"
                            onClick={() => isUnread && onMarkNotificationRead?.(item.id)}
                            className="w-full text-start"
                          >
                            {body}
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}

          {activeTab === 'preferences' && (
            <section
              aria-labelledby="account-preferences-heading"
              className="flex flex-col gap-6 fade-in-fast"
            >
              <div className="flex flex-col gap-1 text-start">
                <h2
                  id="account-preferences-heading"
                  className="font-display text-headline-sm text-on-surface"
                >
                  {t('account.preferencesHeading')}
                </h2>
                <p className="text-body-md text-on-surface-variant">
                  {t('account.preferencesDesc')}
                </p>
              </div>

              {/* Reading Theme Picker */}
              <div className="flex flex-col gap-3">
                <h3 className="text-title-md text-on-surface font-semibold text-start">
                  {t('account.themeHeading')}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    {
                      key: 'light',
                      label: t('account.themeLight'),
                      desc: t('account.themeLightDesc'),
                      swatch: 'bg-white border-gray-200',
                      Icon: Sun,
                    },
                    {
                      key: 'paper',
                      label: t('account.themePaper'),
                      desc: t('account.themePaperDesc'),
                      swatch: 'bg-[#FAF7F2] border-[#DDD4C4]',
                      Icon: BookOpen,
                    },
                    {
                      key: 'dark',
                      label: t('account.themeDark'),
                      desc: t('account.themeDarkDesc'),
                      swatch: 'bg-[#1A1A1A] border-[#383838]',
                      Icon: Moon,
                    },
                  ].map((option) => {
                    const OptionIcon = option.Icon;
                    const active = theme === option.key;
                    return (
                      <button
                        key={option.key}
                        type="button"
                        onClick={() => onThemeChange?.(option.key)}
                        aria-pressed={active}
                        className={`rounded-xl p-4 flex flex-col gap-3 text-start transition-all duration-150 border ${
                          active
                            ? 'bg-primary-container/35 border-primary ring-1 ring-primary'
                            : 'bg-surface-container border-outline-variant hover:border-on-surface/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 w-full">
                          <span
                            className={`w-10 h-7 rounded-md border ${option.swatch}`}
                            aria-hidden="true"
                          />
                          <OptionIcon
                            className={`w-4 h-4 shrink-0 ${
                              active ? 'text-primary' : 'text-on-surface-variant'
                            }`}
                            aria-hidden="true"
                          />
                        </div>
                        <div className="flex flex-col gap-0.5">
                          <span className="text-label-lg text-on-surface font-semibold">
                            {option.label}
                          </span>
                          <span className="text-label-sm text-on-surface-variant">
                            {option.desc}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Language Picker */}
              {Array.isArray(languages) && languages.length > 0 && (
                <div className="flex flex-col gap-3 pt-2">
                  <div className="flex items-center gap-2">
                    <Globe className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                    <h3 className="text-title-md text-on-surface font-semibold text-start">
                      {t('account.languageHeading')}
                    </h3>
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    {languages.map((lang) => {
                      const code = typeof lang === 'string' ? lang : lang.code;
                      const label = typeof lang === 'string' ? lang.toUpperCase() : lang.label || lang.name || code;
                      const active = String(locale).toLowerCase() === String(code).toLowerCase();
                      return (
                        <button
                          key={code}
                          type="button"
                          onClick={() => onLocaleChange?.(code)}
                          aria-pressed={active}
                          className={`px-4 py-2.5 rounded-lg text-label-md font-semibold transition-colors duration-120 border ${
                            active
                              ? 'bg-primary text-on-primary border-primary'
                              : 'bg-surface-container text-on-surface border-outline-variant hover:border-on-surface/40'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
