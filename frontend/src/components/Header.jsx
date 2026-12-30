import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronDown,
  Heart,
  Loader2,
  LogOut,
  Menu,
  Package,
  Search,
  Settings,
  ShieldCheck,
  ShoppingCart,
  User,
  X,
} from 'lucide-react';
import BookCover from './BookCover.jsx';
import BrandLogo from './BrandLogo.jsx';
import LanguageSwitcher from './LanguageSwitcher.jsx';
import UtilityBar from './UtilityBar.jsx';
import { useI18n } from '../context/I18nContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import {
  getCategories,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  searchBooks,
} from '../lib/api.js';
import {
  formatCompactBadge,
  formatMad,
  getBookPath,
  joinAuthors,
} from '../lib/format.js';

const KNOWN_FORMATS = new Set(['PAPERBACK', 'HARDCOVER', 'POCKET']);

function getActiveUtilityKey(pathname, search) {
  const params = new URLSearchParams(search);
  if (pathname === '/account' && params.get('tab') === 'orders') return 'orders';
  if (pathname === '/catalog') {
    if (params.get('inStockOnly') === 'true') return 'instock';
    if (params.get('sort') === 'price_asc') return 'lowprice';
    if (params.get('sort') === 'newest') return 'newest';
  }
  return null;
}

const MOBILE_UTILITY_LINKS = [
  { key: 'newest', labelKey: 'nav.newArrivals', to: '/catalog?sort=newest' },
  { key: 'instock', labelKey: 'nav.inStockNow', to: '/catalog?inStockOnly=true' },
  { key: 'lowprice', labelKey: 'nav.lowPrices', to: '/catalog?sort=price_asc' },
  { key: 'orders', labelKey: 'nav.trackOrder', to: '/account?tab=orders' },
];

export default function Header() {
  const location = useLocation();
  const navigate = useNavigate();
  const { locale, setLocale, languages, t } = useI18n();
  const { user, token, isAuthenticated, logout } = useAuth();
  const { items, subtotalMad, totalItems, clearLocalCart } = useCart();

  const urlQuery =
    location.pathname === '/catalog'
      ? new URLSearchParams(location.search).get('q') || ''
      : '';

  const [query, setQuery] = useState(urlQuery);
  const [searchFocused, setSearchFocused] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchAttemptedQuery, setSearchAttemptedQuery] = useState('');
  const [categories, setCategories] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [notifUnreadOverride, setNotifUnreadOverride] = useState(null);
  const [notifLoading, setNotifLoading] = useState(false);
  const [openMenu, setOpenMenu] = useState(null); // null | 'account' | 'basket' | 'language' | 'cat:<slug>'
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const headerRef = useRef(null);
  const searchWrapperRef = useRef(null);
  const activeUtilityKey = getActiveUtilityKey(location.pathname, location.search);

  useEffect(() => {
    const controller = new AbortController();
    getCategories({ signal: controller.signal })
      .then((list) => {
        if (!controller.signal.aborted) {
          setCategories(Array.isArray(list) ? list : []);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !token) {
      setNotifications([]);
      setNotifUnreadOverride(null);
      setNotifLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    setNotifLoading(true);
    getNotifications(token, { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        if (Array.isArray(data)) {
          setNotifications(data);
          setNotifUnreadOverride(null);
        } else if (data && typeof data === 'object') {
          const list = Array.isArray(data.items)
            ? data.items
            : Array.isArray(data.notifications)
              ? data.notifications
              : [];
          setNotifications(list);
          setNotifUnreadOverride(
            typeof data.unreadCount === 'number' ? data.unreadCount : null,
          );
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setNotifications([]);
          setNotifUnreadOverride(null);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setNotifLoading(false);
        }
      });

    return () => controller.abort();
  }, [openMenu, isAuthenticated, token]);

  async function handleMarkNotificationRead(idOrItem) {
    const id = idOrItem && typeof idOrItem === 'object' ? idOrItem.id : idOrItem;
    if (!token || id === undefined || id === null) return;
    try {
      await markNotificationRead(token, id);
      setNotifications((prev) =>
        prev.map((item) =>
          String(item.id) === String(id) ? { ...item, read: true, isRead: true } : item,
        ),
      );
      setNotifUnreadOverride((prev) => (typeof prev === 'number' ? Math.max(0, prev - 1) : null));
    } catch {
      // Keep current notification state if request fails.
    }
  }

  async function handleMarkAllNotificationsRead() {
    if (!token) return;
    try {
      await markAllNotificationsRead(token);
      setNotifications((prev) =>
        prev.map((item) => ({ ...item, read: true, isRead: true })),
      );
      setNotifUnreadOverride(0);
    } catch {
      // Keep current notification state if request fails.
    }
  }

  const unreadCount =
    typeof notifUnreadOverride === 'number'
      ? notifUnreadOverride
      : notifications.filter((item) => !item.read && !item.isRead).length;

  useEffect(() => {
    if (location.pathname === '/catalog') {
      setQuery(urlQuery);
    }
  }, [location.pathname, urlQuery]);

  useEffect(() => {
    setOpenMenu(null);
    setMobileMenuOpen(false);
    setSearchFocused(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!searchFocused || trimmed.length < 2) {
      setSearchResults([]);
      setSearchLoading(false);
      setSearchAttemptedQuery('');
      return undefined;
    }

    const controller = new AbortController();
    setSearchLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const data = await searchBooks({ q: trimmed, size: 5 }, { signal: controller.signal });
        if (!controller.signal.aborted) {
          setSearchResults(Array.isArray(data?.content) ? data.content.slice(0, 5) : []);
          setSearchAttemptedQuery(trimmed);
        }
      } catch (err) {
        if (err.name === 'AbortError') return;
        if (!controller.signal.aborted) {
          setSearchResults([]);
          setSearchAttemptedQuery(trimmed);
        }
      } finally {
        if (!controller.signal.aborted) {
          setSearchLoading(false);
        }
      }
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, searchFocused]);

  useEffect(() => {
    function handlePointerDown(event) {
      if (headerRef.current && !headerRef.current.contains(event.target)) {
        setOpenMenu(null);
      }
      if (searchWrapperRef.current && !searchWrapperRef.current.contains(event.target)) {
        setSearchFocused(false);
      }
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setOpenMenu(null);
        setMobileMenuOpen(false);
        setSearchFocused(false);
      }
    }
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  function handleSearchSubmit(event) {
    event.preventDefault();
    const trimmed = query.trim();
    if (trimmed) {
      navigate(`/catalog?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/catalog');
    }
    setSearchFocused(false);
    setMobileMenuOpen(false);
  }

  const trimmedQuery = query.trim();
  const showAutocomplete = searchFocused && trimmedQuery.length >= 2;

  function toggleMenu(name) {
    setOpenMenu((prev) => (prev === name ? null : name));
  }

  function handleSignOut() {
    logout();
    clearLocalCart();
    setOpenMenu(null);
    navigate('/');
  }

  const displayName = user?.fullName?.split(' ')[0] || t('header.myAccount');

  return (
    <header ref={headerRef} className="sticky top-0 z-30 bg-[#111111] text-white shadow-sm">
      {/* Top Bar */}
      <div className="max-w-[1280px] mx-auto px-gutter-md lg:px-gutter-xl h-20 flex items-center justify-between gap-3 lg:gap-gutter-lg">
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-expanded={mobileMenuOpen}
            aria-label={t('nav.mobileMenuLabel')}
            className="lg:hidden p-2 -ms-2 rounded text-white hover:bg-white/10 transition-colors duration-120"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>

          <Link to="/" className="shrink-0 rounded py-1">
            <BrandLogo dark />
          </Link>
        </div>

        {/* Desktop ISBN-first Search Bar with Live Autocomplete */}
        <form
          ref={searchWrapperRef}
          onSubmit={handleSearchSubmit}
          role="search"
          className="relative flex-1 max-w-2xl hidden md:block"
        >
          <label htmlFor="header-search-input" className="sr-only">
            {t('header.searchLabel')}
          </label>
          <div className="flex items-stretch bg-white rounded overflow-hidden shadow-sm">
            <span className="inline-flex items-center ps-3 text-on-surface-variant" aria-hidden="true">
              <Search className="w-4 h-4" />
            </span>
            <input
              id="header-search-input"
              type="search"
              autoComplete="off"
              aria-expanded={showAutocomplete}
              aria-controls="header-search-autocomplete"
              value={query}
              onFocus={() => {
                setOpenMenu(null);
                setSearchFocused(true);
              }}
              onChange={(e) => {
                setQuery(e.target.value);
                setSearchFocused(true);
              }}
              placeholder={t('header.searchPlaceholder')}
              className="flex-1 min-w-0 px-3 py-2.5 bg-transparent border-0 text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none"
            />
            <button
              type="submit"
              className="px-6 bg-primary hover:bg-primary-hover text-on-primary text-label-lg inline-flex items-center justify-center transition-colors duration-120 shrink-0"
            >
              {t('header.searchSubmit')}
            </button>
          </div>

          {showAutocomplete && (
            <div
              id="header-search-autocomplete"
              className="absolute inset-x-0 top-full mt-2 rounded-lg bg-surface border border-outline-variant shadow-lg z-50 overflow-hidden"
            >
              {searchLoading ? (
                <div className="px-4 py-3.5 flex items-center gap-2 text-body-md text-on-surface-variant">
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                  <span>{t('header.autocompleteLoading')}</span>
                </div>
              ) : searchResults.length === 0 && searchAttemptedQuery === trimmedQuery ? (
                <p className="px-4 py-3.5 text-body-md text-on-surface-variant">
                  {t('header.autocompleteNoResults')}
                </p>
              ) : searchResults.length > 0 ? (
                <ul className="divide-y divide-outline-variant">
                  {searchResults.map((book) => {
                    const authorLabel = joinAuthors(book.authors, t('common.unknownAuthor'));
                    const formatKey = String(book.format || '').toUpperCase();
                    const formatBadge = book.format
                      ? KNOWN_FORMATS.has(formatKey)
                        ? t(`format.short.${formatKey}`)
                        : formatCompactBadge(book.format)
                      : '';
                    return (
                      <li key={book.id}>
                        <Link
                          to={getBookPath(book)}
                          onClick={() => setSearchFocused(false)}
                          className="flex items-center gap-3 px-4 py-2.5 hover:bg-surface-container transition-colors duration-120"
                        >
                          <div className="w-9 h-12 rounded-sm overflow-hidden bg-surface-container shrink-0">
                            <BookCover
                              src={book.coverImageUrl}
                              alt={book.title}
                              title={book.title}
                              author={authorLabel}
                              language={book.language}
                              placeholderCompact
                            />
                          </div>
                          <div className="flex-1 min-w-0 text-start">
                            <p className="text-body-md font-medium text-on-surface truncate">
                              {book.title}
                            </p>
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-label-sm text-on-surface-variant truncate">
                                {authorLabel}
                              </span>
                              {formatBadge && (
                                <span className="px-1.5 py-0.5 rounded bg-surface-container text-[11px] font-semibold text-on-surface-variant shrink-0">
                                  {formatBadge}
                                </span>
                              )}
                            </div>
                          </div>
                          <span
                            className="text-label-lg text-on-surface tabular-nums font-semibold shrink-0"
                            dir="ltr"
                          >
                            {formatMad(book.priceMad)}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : null}

              <Link
                to={`/catalog?q=${encodeURIComponent(trimmedQuery)}`}
                onClick={() => setSearchFocused(false)}
                className="flex items-center justify-between gap-2 px-4 py-2.5 bg-surface-container hover:bg-surface-variant text-label-md text-primary border-t border-outline-variant transition-colors duration-120"
              >
                <span className="truncate">
                  {t('header.autocompleteSeeAll', { query: trimmedQuery })}
                </span>
                <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
              </Link>
            </div>
          )}
        </form>

        {/* Language Switcher + Account & Basket Dropdowns */}
        <div
          className="flex items-center gap-2 sm:gap-gutter-md shrink-0 relative"
        >
          <LanguageSwitcher
            dark
            locale={locale}
            onChange={setLocale}
            languages={languages}
            open={openMenu === 'language'}
            onToggle={() => toggleMenu('language')}
            onClose={() => setOpenMenu((prev) => (prev === 'language' ? null : prev))}
          />

          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('account')}
              aria-expanded={openMenu === 'account'}
              aria-controls="account-dropdown"
              className="relative inline-flex items-center gap-1.5 text-label-md text-white hover:text-primary-container transition-colors duration-120 py-1.5 px-2 rounded hover:bg-white/10"
            >
              <span className="relative inline-flex">
                <User className="w-5 h-5" aria-hidden="true" />
                {isAuthenticated && unreadCount > 0 && (
                  <span
                    aria-label={t('notifications.heading')}
                    className="absolute -top-1.5 -end-2 min-w-[17px] h-[17px] px-1 rounded-full bg-primary text-white text-[10px] font-bold leading-none flex items-center justify-center ring-2 ring-[#111111] tabular-nums"
                  >
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </span>
              <span className="hidden sm:inline max-w-[110px] truncate">
                {isAuthenticated ? displayName : t('header.myAccount')}
              </span>
              <ChevronDown className="w-4 h-4 hidden sm:inline" aria-hidden="true" />
            </button>

            {openMenu === 'account' && (
              <div
                id="account-dropdown"
                className="absolute end-0 mt-3 w-72 rounded-lg bg-surface border border-outline-variant shadow-lg p-4 z-50 flex flex-col gap-3"
              >
                {isAuthenticated && user ? (
                  <>
                    <div className="pb-2 border-b border-outline-variant">
                      <p className="text-label-sm text-on-surface-variant">
                        {t('header.signedInAs')}
                      </p>
                      <p className="text-title-md text-on-surface truncate">
                        {user.fullName}
                      </p>
                      <p className="text-label-sm text-on-surface-variant truncate" dir="ltr">
                        {user.email}
                      </p>
                      <span className="inline-flex mt-1.5 px-2 py-0.5 rounded-full bg-surface-container text-label-sm text-on-surface-variant">
                        {user.role === 'ADMIN'
                          ? t('header.roleAdmin')
                          : t('header.roleUser')}
                      </span>
                    </div>
                    <div className="flex flex-col gap-1">
                      <Link
                        to="/account"
                        className="px-3 py-2 rounded text-body-md text-on-surface hover:bg-surface-container transition-colors duration-120 inline-flex items-center gap-2"
                      >
                        <User className="w-4 h-4 text-on-surface-variant" aria-hidden="true" />
                        <span>{t('header.myAccountLink')}</span>
                      </Link>
                      <Link
                        to="/account?tab=orders"
                        className="px-3 py-2 rounded text-body-md text-on-surface hover:bg-surface-container transition-colors duration-120 inline-flex items-center gap-2"
                      >
                        <Package className="w-4 h-4 text-on-surface-variant" aria-hidden="true" />
                        <span>{t('header.myOrders')}</span>
                      </Link>
                      <Link
                        to="/account?tab=wishlist"
                        className="px-3 py-2 rounded text-body-md text-on-surface hover:bg-surface-container transition-colors duration-120 inline-flex items-center gap-2"
                      >
                        <Heart className="w-4 h-4 text-on-surface-variant" aria-hidden="true" />
                        <span>{t('header.myFavorites')}</span>
                      </Link>
                      <Link
                        to="/account?tab=notifications"
                        className="px-3 py-2 rounded text-body-md text-on-surface hover:bg-surface-container transition-colors duration-120 flex items-center justify-between gap-2"
                      >
                        <span className="inline-flex items-center gap-2 min-w-0">
                          <Bell
                            className={`w-4 h-4 shrink-0 ${
                              unreadCount > 0 ? 'text-primary' : 'text-on-surface-variant'
                            }`}
                            aria-hidden="true"
                          />
                          <span className="truncate">{t('notifications.heading')}</span>
                        </span>
                        {unreadCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-primary text-white text-[11px] font-bold leading-none tabular-nums shrink-0">
                            {unreadCount > 99 ? '99+' : unreadCount}
                          </span>
                        )}
                      </Link>
                      <Link
                        to="/account?tab=preferences"
                        className="px-3 py-2 rounded text-body-md text-on-surface hover:bg-surface-container transition-colors duration-120 inline-flex items-center gap-2"
                      >
                        <Settings className="w-4 h-4 text-on-surface-variant" aria-hidden="true" />
                        <span>{t('account.preferencesTab')}</span>
                      </Link>
                      {user.role === 'ADMIN' && (
                        <Link
                          to="/admin"
                          className="px-3 py-2 rounded text-body-md text-on-surface hover:bg-surface-container transition-colors duration-120 inline-flex items-center gap-2"
                        >
                          <ShieldCheck className="w-4 h-4 text-primary" aria-hidden="true" />
                          <span>{t('header.adminPanel')}</span>
                        </Link>
                      )}
                    </div>
                    <div className="pt-2 border-t border-outline-variant">
                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="w-full px-3 py-2 rounded text-body-md text-error hover:bg-primary-container transition-colors duration-120 inline-flex items-center gap-2 text-start"
                      >
                        <LogOut className="w-4 h-4" aria-hidden="true" />
                        <span>{t('header.signOut')}</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="pb-2 border-b border-outline-variant">
                      <p className="text-title-md text-on-surface">
                        {t('header.accountMenuTitle')}
                      </p>
                      <p className="text-label-sm text-on-surface-variant mt-0.5">
                        {t('header.accountMenuSubtitle')}
                      </p>
                    </div>
                    <div className="flex flex-col gap-2">
                      <Link
                        to="/auth"
                        className="w-full py-2.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-label-md text-center transition-colors duration-120"
                      >
                        {t('header.signIn')}
                      </Link>
                      <Link
                        to="/auth?tab=register"
                        className="w-full py-2 rounded border border-outline-variant hover:bg-surface-container text-on-surface text-label-md text-center transition-colors duration-120"
                      >
                        {t('header.createAccount')}
                      </Link>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('basket')}
              aria-expanded={openMenu === 'basket'}
              aria-controls="basket-dropdown"
              className="relative inline-flex items-center gap-2 text-label-md bg-primary hover:bg-primary-hover text-white transition-colors duration-120 py-2 px-3.5 rounded font-semibold"
            >
              <ShoppingCart className="w-[18px] h-[18px]" aria-hidden="true" />
              <span className="hidden sm:inline">{t('header.basket')}</span>
              {totalItems > 0 && (
                <span
                  className="absolute -top-2 -end-2 min-w-[20px] h-[20px] px-1 rounded-full bg-white text-primary text-[11px] font-bold flex items-center justify-center tabular-nums shadow"
                  aria-label={String(totalItems)}
                >
                  {totalItems > 99 ? '99+' : totalItems}
                </span>
              )}
            </button>

            {openMenu === 'basket' && (
              <div
                id="basket-dropdown"
                className="absolute end-0 mt-3 w-80 sm:w-96 rounded-xl bg-surface border border-outline-variant shadow-xl p-4 z-50 flex flex-col gap-3 fade-in-fast"
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-outline-variant">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-title-md text-on-surface truncate">
                      {t('header.basketTitle')}
                    </span>
                    {totalItems > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant text-[11px] font-semibold tabular-nums shrink-0">
                        {totalItems}
                      </span>
                    )}
                  </div>
                  <span className="text-label-sm text-secondary shrink-0">
                    {t('common.codReady')}
                  </span>
                </div>

                {items.length === 0 ? (
                  <>
                    <p className="text-body-md text-on-surface-variant">
                      {t('header.emptyBasket')}
                    </p>
                    <Link
                      to="/catalog"
                      className="w-full py-2.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-label-md text-center transition-colors duration-120"
                    >
                      {t('header.continueBrowsing')}
                    </Link>
                  </>
                ) : (
                  <>
                    <ul className="flex flex-col gap-2 max-h-72 overflow-y-auto overscroll-contain pe-1">
                      {items.map((item) => (
                        <li
                          key={item.id ?? item.bookId}
                          className="flex items-center gap-3 p-1.5 rounded-lg hover:bg-surface-container/70 transition-colors duration-120"
                        >
                          <Link
                            to={`/books/${item.bookId}`}
                            className="w-9 h-12 rounded-sm overflow-hidden bg-surface-container shrink-0"
                          >
                            <BookCover
                              src={item.coverImageUrl}
                              title={item.title}
                              language={item.language}
                              placeholderCompact
                            />
                          </Link>

                          <div className="flex-1 min-w-0 text-start">
                            <Link
                              to={`/books/${item.bookId}`}
                              className="text-label-md text-on-surface hover:text-primary line-clamp-1 font-medium transition-colors duration-120"
                            >
                              {item.title}
                            </Link>
                            <span
                              className="text-[11px] text-on-surface-variant tabular-nums"
                              dir="ltr"
                            >
                              {item.quantity}× {formatMad(item.unitPriceMad ?? item.priceMad)}
                            </span>
                          </div>

                          <span
                            className="text-label-md text-on-surface tabular-nums font-semibold shrink-0"
                            dir="ltr"
                          >
                            {formatMad(item.lineTotalMad)}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <div className="pt-2 border-t border-outline-variant flex items-center justify-between">
                      <span className="text-label-md text-on-surface-variant">
                        {t('cart.subtotal')}
                      </span>
                      <span
                        className="text-title-md text-on-surface tabular-nums font-semibold"
                        dir="ltr"
                      >
                        {formatMad(subtotalMad)}
                      </span>
                    </div>
                    <Link
                      to="/cart"
                      className="w-full py-2.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-label-md text-center transition-colors duration-120"
                    >
                      {t('header.viewBasketCheckout')}
                    </Link>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Search Bar */}
      <div className="md:hidden px-gutter-md pb-3">
        <form onSubmit={handleSearchSubmit} role="search" className="flex items-stretch">
          <label htmlFor="mobile-search-input" className="sr-only">
            {t('header.searchLabel')}
          </label>
          <input
            id="mobile-search-input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('header.searchPlaceholderMobile')}
            className="flex-1 min-w-0 px-3.5 py-2 rounded-s bg-surface border border-outline-variant border-e-0 text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          />
          <button
            type="submit"
            aria-label={t('header.searchButtonAria')}
            className="px-4 rounded-e bg-primary hover:bg-primary-hover text-on-primary text-label-md inline-flex items-center justify-center transition-colors duration-120 shrink-0"
          >
            <Search className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>
      </div>

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-surface border-t border-outline-variant px-gutter-md py-3 flex flex-col gap-1">
          <p className="text-label-sm text-on-surface-variant uppercase tracking-wider px-2 pb-1">
            {t('nav.catalogHeading')}
          </p>
          {MOBILE_UTILITY_LINKS.map((item) => {
            const active = activeUtilityKey === item.key;
            return (
              <Link
                key={item.key}
                to={item.to}
                className={`px-3 py-2 rounded text-label-md transition-colors duration-120 ${
                  active
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface hover:bg-surface-container'
                }`}
              >
                {t(item.labelKey)}
              </Link>
            );
          })}
          <div className="h-px bg-outline-variant my-2" />
          <div className="flex flex-wrap gap-3 px-2 py-1 text-body-md text-on-surface-variant">
            {!isAuthenticated && (
              <Link to="/auth" className="text-primary font-medium">
                {t('header.signIn')}
              </Link>
            )}
            <Link to="/cart" className="hover:text-primary">
              {t('header.basket')}
            </Link>
            <Link to="/faq" className="hover:text-primary">
              {t('nav.faq')}
            </Link>
            <Link to="/contact" className="hover:text-primary">
              {t('nav.contact')}
            </Link>
            <Link to="/privacy" className="hover:text-primary">
              {t('nav.privacy')}
            </Link>
          </div>
        </div>
      )}

      {/* Slim Black Category Mega-Menu Bar */}
      <UtilityBar
        categories={categories}
        activeKey={activeUtilityKey}
        openKey={openMenu?.startsWith('cat:') ? openMenu.slice(4) : null}
        onOpenMenu={(slug) => setOpenMenu(`cat:${slug}`)}
        onToggleMenu={(slug) => toggleMenu(`cat:${slug}`)}
        onCloseMenu={() => setOpenMenu((prev) => (prev?.startsWith('cat:') ? null : prev))}
        t={t}
      />
    </header>
  );
}
