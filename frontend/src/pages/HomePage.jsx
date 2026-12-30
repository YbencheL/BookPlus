import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Truck,
} from 'lucide-react';
import BookCard from '../components/BookCard.jsx';
import BookCardSkeleton from '../components/BookCardSkeleton.jsx';
import BookCover from '../components/BookCover.jsx';
import { EmptyState, ErrorBanner } from '../components/ErrorBanner.jsx';
import RecentlyViewedStrip from '../components/RecentlyViewedStrip.jsx';
import { useI18n } from '../context/I18nContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { searchBooks } from '../lib/api.js';
import { formatMad, getBookPath, joinAuthors } from '../lib/format.js';
import { clearRecentlyViewed, getRecentlyViewed } from '../lib/recentlyViewed.js';

const HERO_SLIDES = [
  {
    key: 'slide1',
    ctaTo: '/catalog',
  },
  {
    key: 'slide2',
    ctaTo: '/catalog?languages=FR',
  },
  {
    key: 'slide3',
    ctaTo: '/catalog?languages=MA',
  },
];

const HERO_DURATION_MS = 6000;

const SIDEBAR_LANGUAGES = [
  { code: 'FR', labelKey: 'language.fr', to: '/catalog?languages=FR&inStockOnly=true', active: true },
  { code: 'EN', labelKey: 'language.en', to: '/catalog?languages=EN&inStockOnly=true', active: false },
  { code: 'AR', labelKey: 'language.ar', to: '/catalog?languages=AR&inStockOnly=true', active: false },
  { code: 'MA', labelKey: 'language.ma', to: '/catalog?languages=MA&inStockOnly=true', active: false },
];

const HERO_STACK_TRANSFORMS = [
  'rotate-[-9deg] -translate-x-12 translate-y-3 z-10',
  'rotate-[1deg] -translate-y-2 z-20',
  'rotate-[9deg] translate-x-12 translate-y-4 z-10',
];

export default function HomePage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const currentUserId = user?.id ?? null;

  const [books, setBooks] = useState([]);
  const [booksLoading, setBooksLoading] = useState(true);
  const [booksError, setBooksError] = useState(null);
  const [curatedRows, setCuratedRows] = useState([]);

  const [heroIndex, setHeroIndex] = useState(0);
  const [heroHovered, setHeroHovered] = useState(false);
  const [recentlyViewed, setRecentlyViewed] = useState(() => getRecentlyViewed(currentUserId));
  const [similarRecentBooks, setSimilarRecentBooks] = useState([]);

  useEffect(() => {
    setRecentlyViewed(getRecentlyViewed(currentUserId));
  }, [currentUserId]);

  useEffect(() => {
    if (recentlyViewed.length === 0 || recentlyViewed.length >= 5) {
      setSimilarRecentBooks([]);
      return undefined;
    }

    const controller = new AbortController();
    const anchor = recentlyViewed[0];
    const needed = 8;
    const seen = new Set(recentlyViewed.map((b) => String(b.id)));
    const authorName =
      typeof anchor?.authors?.[0] === 'string'
        ? anchor.authors[0]
        : anchor?.authors?.[0]?.name || '';

    async function loadSimilar() {
      const collected = [];
      const appendUnique = (items) => {
        for (const item of items) {
          if (!item || item.id === undefined) continue;
          const key = String(item.id);
          if (seen.has(key)) continue;
          seen.add(key);
          collected.push(item);
          if (collected.length >= needed) break;
        }
      };

      if (authorName) {
        try {
          const res = await searchBooks({ author: authorName, size: 8 }, { signal: controller.signal });
          appendUnique(Array.isArray(res?.content) ? res.content : []);
        } catch {
          // Fall through to language/newest query.
        }
      }
      if (collected.length < needed && anchor?.language) {
        try {
          const res = await searchBooks(
            { languages: [anchor.language], size: 10 },
            { signal: controller.signal },
          );
          appendUnique(Array.isArray(res?.content) ? res.content : []);
        } catch {
          // Fall through to newest query.
        }
      }
      if (collected.length < needed) {
        try {
          const res = await searchBooks(
            { sort: 'newest', size: 10 },
            { signal: controller.signal },
          );
          appendUnique(Array.isArray(res?.content) ? res.content : []);
        } catch {
          // Leave whatever we collected.
        }
      }
      if (!controller.signal.aborted) {
        setSimilarRecentBooks(collected.slice(0, needed));
      }
    }

    loadSimilar();
    return () => controller.abort();
  }, [recentlyViewed]);

  const loadBooks = useCallback(async (signal) => {
    setBooksLoading(true);
    setBooksError(null);
    try {
      const data = await searchBooks({ sort: 'newest', page: 0, size: 12 }, { signal });
      setBooks(Array.isArray(data?.content) ? data.content : []);
    } catch (err) {
      if (err.name === 'AbortError') return;
      setBooksError(err.message || '');
    } finally {
      if (!signal?.aborted) {
        setBooksLoading(false);
      }
    }
  }, []);

  const loadCuratedRows = useCallback(async (signal) => {
    const fetchScifiOrFiction = async () => {
      const primary = await searchBooks({ categorySlug: 'science-fiction', size: 10 }, { signal });
      const primaryItems = Array.isArray(primary?.content) ? primary.content : [];
      if (primaryItems.length >= 6) {
        return { items: primaryItems, to: '/catalog?categorySlug=science-fiction' };
      }
      const fallback = await searchBooks({ categorySlug: 'fiction', size: 10 }, { signal });
      const fallbackItems = Array.isArray(fallback?.content) ? fallback.content : [];
      const seen = new Set(primaryItems.map((b) => b.id));
      const merged = [...primaryItems, ...fallbackItems.filter((b) => !seen.has(b.id))].slice(0, 10);
      return { items: merged, to: '/catalog?categorySlug=science-fiction' };
    };

    const settled = await Promise.allSettled([
      fetchScifiOrFiction(),
      searchBooks({ languages: ['FR'], size: 8 }, { signal }).then((res) => ({
        items: Array.isArray(res?.content) ? res.content : [],
        to: '/catalog?languages=FR',
      })),
      searchBooks({ languages: ['AR', 'MA'], size: 8 }, { signal }).then((res) => ({
        items: Array.isArray(res?.content) ? res.content : [],
        to: '/catalog?languages=AR&languages=MA',
      })),
      searchBooks({ maxPrice: 100, sort: 'price_asc', size: 8 }, { signal }).then((res) => ({
        items: Array.isArray(res?.content) ? res.content : [],
        to: '/catalog?maxPrice=100&sort=price_asc',
      })),
    ]);

    if (signal?.aborted) return;

    const definitions = [
      { key: 'scifiClassics', titleKey: 'home.rows.scifiClassics' },
      { key: 'frenchSelection', titleKey: 'home.rows.frenchSelection' },
      { key: 'arabicMoroccan', titleKey: 'home.rows.arabicMoroccan' },
      { key: 'under100Mad', titleKey: 'home.rows.under100Mad' },
    ];

    const rows = definitions
      .map((def, idx) => {
        const result = settled[idx];
        if (result.status !== 'fulfilled' || !result.value?.items?.length) {
          return null;
        }
        return {
          ...def,
          to: result.value.to,
          books: result.value.items,
        };
      })
      .filter(Boolean);

    setCuratedRows(rows);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadBooks(controller.signal);
    loadCuratedRows(controller.signal);
    return () => controller.abort();
  }, [loadBooks, loadCuratedRows]);

  useEffect(() => {
    if (heroHovered) return undefined;
    const timer = window.setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, HERO_DURATION_MS);
    return () => window.clearInterval(timer);
  }, [heroHovered]);

  const recentBooks = books.slice(0, 12);
  const marqueeBooks =
    recentBooks.length >= 4 ? [...recentBooks, ...recentBooks] : recentBooks;
  const heroCovers = (() => {
    const withCover = books.filter((b) => Boolean(b?.coverImageUrl));
    return (withCover.length >= 3 ? withCover : books).slice(0, 3);
  })();

  return (
    <div className="flex flex-col gap-section">
      {/* Main 2-Column Discovery Layout */}
      <div className="flex items-start gap-gutter-xl">
        {/* Left Sidebar — EXACT match to user's screenshot (Quick Links + By Language 2x2 pills, NO By Format!) */}
        <aside
          aria-label={t('home.sidebar.ariaLabel')}
          className="w-56 shrink-0 hidden lg:flex flex-col gap-4 pt-1"
        >
          {/* Card 1: Quick Links */}
          <div className="bg-surface-container rounded-lg p-5 flex flex-col gap-3.5">
            <h2 className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">
              {t('nav.quickLinks')}
            </h2>
            <nav
              aria-label={t('nav.quickLinks')}
              className="flex flex-col gap-3"
            >
              <Link
                to="/catalog?sort=newest"
                className="flex items-center justify-between gap-2 text-body-md font-medium text-on-surface hover:text-primary transition-colors duration-120"
              >
                <span>{t('nav.newArrivals')}</span>
                <ChevronRight className="w-4 h-4 text-on-surface-variant rtl:rotate-180" aria-hidden="true" />
              </Link>
              <Link
                to="/catalog?inStockOnly=true"
                className="inline-flex items-center gap-2 text-body-md font-medium text-on-surface hover:text-secondary transition-colors duration-120"
              >
                <span className="w-2 h-2 rounded-full bg-secondary shrink-0" aria-hidden="true" />
                <span>{t('nav.inStockNow')}</span>
              </Link>
              <Link
                to="/catalog?sort=price_asc"
                className="text-body-md font-medium text-on-surface hover:text-primary transition-colors duration-120"
              >
                {t('nav.lowPrices')}
              </Link>
              <Link
                to="/account?tab=orders"
                className="text-body-md font-medium text-on-surface hover:text-primary transition-colors duration-120"
              >
                {t('nav.trackOrder')}
              </Link>
            </nav>
          </div>

          {/* Card 2: By Language (2x2 compact pill buttons matching screenshot) */}
          <div className="bg-white border border-outline-variant rounded-lg p-5 flex flex-col gap-3">
            <h2 className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">
              {t('nav.byLanguage')}
            </h2>
            <div className="flex flex-wrap gap-2">
              {SIDEBAR_LANGUAGES.map((lang) => (
                <Link
                  key={lang.code}
                  to={lang.to}
                  className={`px-3 py-1.5 rounded text-label-md font-semibold transition-colors duration-120 ${
                    lang.active
                      ? 'bg-[#1a1c1c] text-white hover:bg-primary'
                      : 'bg-surface-container text-on-surface hover:bg-on-surface hover:text-white'
                  }`}
                >
                  {t(lang.labelKey)}
                </Link>
              ))}
            </div>
          </div>
        </aside>

        {/* Right Main Column */}
        <div className="flex-1 min-w-0 flex flex-col gap-gutter-xl">
          {/* 3-Slide Alive Interactive Hero Carousel */}
          <section
            aria-label={t('home.hero.ariaLabel')}
            aria-roledescription="carousel"
            onMouseEnter={() => setHeroHovered(true)}
            onMouseLeave={() => setHeroHovered(false)}
            onFocus={() => setHeroHovered(true)}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) {
                setHeroHovered(false);
              }
            }}
            className="relative rounded-lg overflow-hidden bg-primary text-on-primary"
          >
            {/* Subtle floating decorative shapes */}
            <div
              className="hero-float-ring pointer-events-none absolute -end-20 -top-24 w-72 h-72 rounded-full bg-primary-hover/60"
              aria-hidden="true"
            />
            <div
              className="hero-float-ring pointer-events-none absolute end-24 -bottom-24 w-64 h-64 rounded-full bg-on-surface/15"
              aria-hidden="true"
            />

            {/* Stacked Slides + 3 Real Overlapping Book Covers */}
            <div className="relative z-10 flex items-center justify-between gap-gutter-lg pe-0 lg:pe-10">
              <div className="grid flex-1 min-w-0 overflow-hidden">
                {HERO_SLIDES.map((slide, idx) => {
                  const isActive = idx === heroIndex;
                  return (
                    <div
                      key={slide.key}
                      aria-hidden={!isActive}
                      className={`hero-slide col-start-1 row-start-1 min-h-[360px] lg:min-h-[400px] p-8 sm:p-12 lg:p-14 flex flex-col justify-center items-start gap-4 ${
                        isActive ? 'hero-slide-active' : 'pointer-events-none'
                      }`}
                    >
                      <h1 className="text-[36px] leading-[1.1] sm:text-[48px] sm:leading-[1.08] font-extrabold text-on-primary text-balance max-w-xl">
                        {t(`home.hero.slides.${slide.key}.title`)}
                      </h1>
                      <p className="text-body-lg text-on-primary/90 max-w-lg">
                        {t(`home.hero.slides.${slide.key}.desc`)}
                      </p>
                      <Link
                        to={slide.ctaTo}
                        tabIndex={isActive ? undefined : -1}
                        className="mt-2 inline-block px-7 py-3 rounded bg-surface text-primary hover:bg-surface-container text-label-lg font-semibold shadow-sm transition-colors duration-120"
                      >
                        {t(`home.hero.slides.${slide.key}.cta`)}
                      </Link>
                    </div>
                  );
                })}
              </div>

              {heroCovers.length > 0 && (
                <div
                  className="hero-cover-stack hidden lg:flex items-center justify-center relative w-80 h-72 shrink-0"
                  aria-hidden={false}
                >
                  {heroCovers.map((book, idx) => {
                    const authorLabel = joinAuthors(book.authors, t('common.unknownAuthor'));
                    const tiltClass = HERO_STACK_TRANSFORMS[idx] || '';
                    return (
                      <Link
                        key={book.id}
                        to={getBookPath(book)}
                        aria-label={t('bookCard.viewAria', { title: book.title })}
                        className={`absolute w-36 xl:w-40 aspect-[3/4] rounded-md overflow-hidden border-[3px] border-white shadow-2xl bg-white transition-transform duration-200 hover:scale-105 hover:z-30 ${tiltClass}`}
                      >
                        <BookCover
                          src={book.coverImageUrl}
                          alt={book.title}
                          title={book.title}
                          author={authorLabel}
                          language={book.language}
                          placeholderCompact
                        />
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Carousel Controls & Dots */}
            <div className="absolute bottom-4 end-5 z-20 flex items-center gap-3">
              <div
                className="flex items-center gap-1.5"
                role="tablist"
                aria-label={t('home.hero.slidesAria')}
              >
                {HERO_SLIDES.map((slide, idx) => {
                  const active = idx === heroIndex;
                  const slideTitle = t(`home.hero.slides.${slide.key}.title`);
                  return (
                    <button
                      key={slide.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-label={t('home.hero.slideLabel', {
                        number: idx + 1,
                        title: slideTitle,
                      })}
                      onClick={() => setHeroIndex(idx)}
                      className={`h-2 rounded-full transition-all duration-300 ${
                        active ? 'w-6 bg-surface' : 'w-2 bg-surface/50 hover:bg-surface'
                      }`}
                    />
                  );
                })}
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setHeroIndex(
                      (prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length,
                    )
                  }
                  aria-label={t('home.hero.prevSlide')}
                  className="w-8 h-8 rounded-full bg-on-surface/70 hover:bg-on-surface text-surface flex items-center justify-center transition-colors duration-120"
                >
                  <ChevronLeft className="w-[18px] h-[18px] rtl:rotate-180" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setHeroIndex((prev) => (prev + 1) % HERO_SLIDES.length)}
                  aria-label={t('home.hero.nextSlide')}
                  className="w-8 h-8 rounded-full bg-on-surface/70 hover:bg-on-surface text-surface flex items-center justify-center transition-colors duration-120"
                >
                  <ChevronRight className="w-[18px] h-[18px] rtl:rotate-180" aria-hidden="true" />
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Recently Viewed + Similar Picks (auto-hides when empty) */}
      <RecentlyViewedStrip
        books={recentlyViewed}
        similarBooks={similarRecentBooks}
        onClear={() => {
          clearRecentlyViewed(currentUserId);
          setRecentlyViewed([]);
          setSimilarRecentBooks([]);
        }}
        t={t}
      />

      {/* Curated 5-Column Rows matching Stitch HomeV2.png (Full width for crisp breathing room) */}
      {curatedRows.length > 0 ? (
        <div className="flex flex-col gap-gutter-xl">
          {curatedRows.map((row) => (
            <section
              key={row.key}
              aria-labelledby={`row-heading-${row.key}`}
              className="flex flex-col gap-gutter-md"
            >
              <div className="flex items-center justify-between gap-gutter-md">
                <h2
                  id={`row-heading-${row.key}`}
                  className="flex items-center gap-2.5 text-headline-sm font-bold text-on-surface"
                >
                  <span
                    className="w-1 h-5 rounded-full bg-primary shrink-0"
                    aria-hidden="true"
                  />
                  <span>{t(row.titleKey)}</span>
                </h2>
                <Link
                  to={row.to}
                  className="inline-flex items-center gap-1 text-label-md font-semibold text-primary hover:underline transition-colors duration-120"
                >
                  <span>{t('common.seeAll')}</span>
                  <ChevronRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
                </Link>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 items-stretch">
                {row.books.slice(0, row.key === 'scifiClassics' ? 10 : 5).map((book) => (
                  <BookCard key={book.id} book={book} />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : booksLoading ? (
        <BookCardSkeleton count={10} />
      ) : booksError !== null ? (
        <ErrorBanner
          title={t('home.featured.errorTitle')}
          message={booksError || t('home.featured.errorMessage')}
          onRetry={() => loadBooks()}
        />
      ) : (
        <EmptyState
          title={t('home.featured.emptyTitle')}
          description={t('home.featured.emptyDesc')}
          action={
            <Link
              to="/catalog"
              className="inline-flex items-center px-5 py-2.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-label-md transition-colors duration-120"
            >
              {t('home.featured.emptyCta')}
            </Link>
          }
        />
      )}

      {/* Recently Added — See Books IRL (Seamless Marquee, NO star ratings!) */}
      {!booksLoading && booksError === null && recentBooks.length > 0 && (
        <section aria-labelledby="recently-added-heading" className="flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-gutter-md">
            <h2 id="recently-added-heading" className="text-headline-md text-on-surface">
              {t('home.recent.title')}
            </h2>
            <Link
              to="/catalog?sort=newest"
              className="inline-flex items-center gap-1 text-label-md text-on-surface hover:text-primary transition-colors duration-120"
            >
              <span>{t('common.seeAll')}</span>
              <ChevronRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
            </Link>
          </div>

          <div className="marquee-container">
            <div className="marquee-track">
              {marqueeBooks.map((book, idx) => {
                const isDuplicate = recentBooks.length >= 4 && idx >= recentBooks.length;
                return (
                  <Link
                    key={`${book.id}-${idx}`}
                    to={getBookPath(book)}
                    aria-hidden={isDuplicate ? 'true' : undefined}
                    tabIndex={isDuplicate ? -1 : undefined}
                    className="group flex flex-col gap-2 w-[200px] sm:w-[220px] shrink-0"
                  >
                    <div className="aspect-[3/4] rounded-md bg-surface-container p-3 flex items-center justify-center overflow-hidden">
                      <div className="w-full h-full rounded-sm overflow-hidden">
                        <BookCover
                          src={book.coverImageUrl}
                          alt={isDuplicate ? '' : book.title}
                          title={book.title}
                          author={joinAuthors(book.authors, t('common.unknownAuthor'))}
                          language={book.language}
                          className="w-full h-full object-cover rounded-sm transition-transform duration-200 group-hover:scale-[1.03]"
                        />
                      </div>
                    </div>
                    <h3 className="text-title-md text-on-surface group-hover:text-primary transition-colors duration-120 line-clamp-2">
                      {book.title}
                    </h3>
                    <div className="flex items-center justify-between gap-2 mt-auto">
                      <span className="text-label-lg text-on-surface tabular-nums" dir="ltr">
                        {formatMad(book.priceMad)}
                      </span>
                      {book.inStock ? (
                        <span className="text-label-sm text-secondary">{t('common.inStock')}</span>
                      ) : (
                        <span className="text-label-sm text-on-surface-variant">
                          {t('common.out')}
                        </span>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Seamless 3-Column Trust & Delivery Band */}
      <section
        aria-label={t('home.trust.ariaLabel')}
        className="mt-8 bg-gradient-to-b from-surface-container/60 to-transparent pt-10 pb-8 px-4 sm:px-8"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="flex flex-col items-center text-center gap-3 md:px-8">
            <span className="w-12 h-12 rounded-full bg-primary-container/90 text-primary flex items-center justify-center shrink-0">
              <Truck className="w-[22px] h-[22px]" aria-hidden="true" />
            </span>
            <h3 className="text-title-md text-on-surface font-semibold tracking-tight">
              {t('home.trust.deliveryTitle')}
            </h3>
            <p className="text-body-md text-on-surface-variant leading-relaxed max-w-[260px]">
              {t('home.trust.deliveryDesc')}
            </p>
          </div>

          <div className="flex flex-col items-center text-center gap-3 md:px-8">
            <span className="w-12 h-12 rounded-full bg-primary-container/90 text-primary flex items-center justify-center shrink-0">
              <CreditCard className="w-[22px] h-[22px]" aria-hidden="true" />
            </span>
            <h3 className="text-title-md text-on-surface font-semibold tracking-tight">
              {t('home.trust.codTitle')}
            </h3>
            <p className="text-body-md text-on-surface-variant leading-relaxed max-w-[260px]">
              {t('home.trust.codDesc')}
            </p>
          </div>

          <div className="flex flex-col items-center text-center gap-3 md:px-8">
            <span className="w-12 h-12 rounded-full bg-primary-container/90 text-primary flex items-center justify-center shrink-0">
              <Camera className="w-[22px] h-[22px]" aria-hidden="true" />
            </span>
            <h3 className="text-title-md text-on-surface font-semibold tracking-tight">
              {t('home.trust.photosTitle')}
            </h3>
            <p className="text-body-md text-on-surface-variant leading-relaxed max-w-[260px]">
              {t('home.trust.photosDesc')}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
