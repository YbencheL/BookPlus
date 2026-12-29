import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  Heart,
  LogOut,
  Menu,
  Package,
  Search,
  ShieldCheck,
  ShoppingCart,
  User,
  X,
} from 'lucide-react';
import BrandLogo from './BrandLogo.jsx';
import LanguageSwitcher from './LanguageSwitcher.jsx';
import UtilityBar from './UtilityBar.jsx';
import { useI18n } from '../context/I18nContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { formatMad } from '../lib/format.js';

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
  const { user, isAuthenticated, logout } = useAuth();
  const { items, subtotalMad, totalItems, clearLocalCart } = useCart();

  const urlQuery =
    location.pathname === '/catalog'
      ? new URLSearchParams(location.search).get('q') || ''
      : '';

  const [query, setQuery] = useState(urlQuery);
  const [openMenu, setOpenMenu] = useState(null); // 'account' | 'basket' | null
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const actionsRef = useRef(null);
  const activeUtilityKey = getActiveUtilityKey(location.pathname, location.search);

  useEffect(() => {
    if (location.pathname === '/catalog') {
      setQuery(urlQuery);
    }
  }, [location.pathname, urlQuery]);

  useEffect(() => {
    setOpenMenu(null);
    setMobileMenuOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    function handlePointerDown(event) {
      if (actionsRef.current && !actionsRef.current.contains(event.target)) {
        setOpenMenu(null);
      }
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setOpenMenu(null);
        setMobileMenuOpen(false);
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
    setMobileMenuOpen(false);
  }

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
    <header className="sticky top-0 z-30 bg-surface border-b border-outline-variant">
      {/* Top Bar */}
      <div className="max-w-[1280px] mx-auto px-gutter-md lg:px-gutter-xl h-20 flex items-center justify-between gap-3 lg:gap-gutter-lg">
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-expanded={mobileMenuOpen}
            aria-label={t('nav.mobileMenuLabel')}
            className="lg:hidden p-2 -ms-2 rounded text-on-surface hover:bg-surface-container transition-colors duration-120"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>

          <Link to="/" className="shrink-0 rounded py-1">
            <BrandLogo />
          </Link>
        </div>

        {/* Desktop ISBN-first Search Bar */}
        <form
          onSubmit={handleSearchSubmit}
          role="search"
          className="flex-1 max-w-2xl hidden md:block"
        >
          <label htmlFor="header-search-input" className="sr-only">
            {t('header.searchLabel')}
          </label>
          <div className="flex items-stretch">
            <input
              id="header-search-input"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('header.searchPlaceholder')}
              className="flex-1 min-w-0 px-4 py-2.5 rounded-s bg-surface border border-outline-variant border-e-0 text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
            <button
              type="submit"
              className="px-6 rounded-e bg-primary hover:bg-primary-hover text-on-primary text-label-lg inline-flex items-center justify-center transition-colors duration-120 shrink-0"
            >
              {t('header.searchSubmit')}
            </button>
          </div>
        </form>

        {/* Language Switcher + Account & Basket Dropdowns */}
        <div
          ref={actionsRef}
          className="flex items-center gap-2 sm:gap-gutter-md shrink-0 relative"
        >
          <LanguageSwitcher
            locale={locale}
            onChange={setLocale}
            languages={languages}
          />

          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('account')}
              aria-expanded={openMenu === 'account'}
              aria-controls="account-dropdown"
              className="inline-flex items-center gap-1.5 text-label-md text-on-surface hover:text-primary transition-colors duration-120 py-1.5 px-1"
            >
              <User className="w-5 h-5" aria-hidden="true" />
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
                      {user.role === 'ADMIN' && (
                        <Link
                          to="/admin"
                          className="px-3 py-2 rounded text-body-md text-on-surface hover:bg-surface-container transition-colors duration-120 inline-flex items-center gap-2"
                        >
                          <ShieldCheck className="w-4 h-4 text-primary" aria-hidden="true" />
                          <span>{t('header.adminPanel')}</span>
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="px-3 py-2 rounded text-body-md text-error hover:bg-primary-container transition-colors duration-120 inline-flex items-center gap-2 text-start"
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
              className="inline-flex items-center gap-2 text-label-md text-on-surface hover:text-primary transition-colors duration-120 py-1.5 px-1"
            >
              <span className="relative inline-flex items-center justify-center">
                <ShoppingCart className="w-[22px] h-[22px]" aria-hidden="true" />
                {isAuthenticated && totalItems > 0 && (
                  <span
                    className="absolute -top-2 -end-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-primary text-on-primary text-[11px] font-bold flex items-center justify-center tabular-nums"
                    aria-label={String(totalItems)}
                  >
                    {totalItems > 99 ? '99+' : totalItems}
                  </span>
                )}
              </span>
              <span className="hidden sm:inline">{t('header.basket')}</span>
            </button>

            {openMenu === 'basket' && (
              <div
                id="basket-dropdown"
                className="absolute end-0 mt-3 w-80 rounded-lg bg-surface border border-outline-variant shadow-lg p-4 z-50 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between pb-2 border-b border-outline-variant">
                  <span className="text-title-md text-on-surface">
                    {t('header.basketTitle')}
                  </span>
                  <span className="text-label-sm text-secondary">
                    {t('common.codReady')}
                  </span>
                </div>

                {!isAuthenticated ? (
                  <>
                    <p className="text-body-md text-on-surface-variant">
                      {t('cart.signInDescription')}
                    </p>
                    <Link
                      to="/auth"
                      state={{ from: '/cart' }}
                      className="w-full py-2.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-label-md text-center transition-colors duration-120"
                    >
                      {t('header.signIn')}
                    </Link>
                  </>
                ) : items.length === 0 ? (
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
                    <ul className="flex flex-col gap-2 max-h-56 overflow-y-auto">
                      {items.slice(0, 4).map((item) => (
                        <li
                          key={item.id}
                          className="flex items-center justify-between gap-2 text-body-md"
                        >
                          <Link
                            to={`/books/${item.bookId}`}
                            className="text-on-surface hover:text-primary truncate flex-1"
                          >
                            {item.quantity}× {item.title}
                          </Link>
                          <span
                            className="text-on-surface tabular-nums font-medium shrink-0"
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

      {/* Slim Left-Only Black Utility Bar */}
      <UtilityBar activeKey={activeUtilityKey} t={t} />
    </header>
  );
}
