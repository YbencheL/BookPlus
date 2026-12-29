import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CreditCard,
  Tag,
  Truck,
} from 'lucide-react';
import BookCard from '../components/BookCard.jsx';
import BookCardSkeleton from '../components/BookCardSkeleton.jsx';
import BookCover from '../components/BookCover.jsx';
import { EmptyState, ErrorBanner } from '../components/ErrorBanner.jsx';
import { useI18n } from '../context/I18nContext.jsx';
import { getCategories, searchBooks } from '../lib/api.js';
import { formatMad, getBookPath, joinAuthors } from '../lib/format.js';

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

const TRENDING_TAGS = [
  { labelKey: 'home.tags.mahiBinebine', to: '/catalog?q=Mahi%20Binebine' },
  { labelKey: 'home.tags.latestReleases', to: '/catalog?sort=newest' },
  { labelKey: 'home.tags.onePiece', to: '/catalog?q=One%20Piece' },
  { labelKey: 'home.tags.franzKafka', to: '/catalog?q=Kafka' },
  { labelKey: 'home.tags.frenchClassics', to: '/catalog?languages=FR' },
  { labelKey: 'home.tags.inStockNow', to: '/catalog?inStockOnly=true' },
];

const INITIAL_CATEGORIES_COUNT = 6;

export default function HomePage() {
  const { t } = useI18n();

  const [books, setBooks] = useState([]);
  const [booksLoading, setBooksLoading] = useState(true);
  const [booksError, setBooksError] = useState(null);

  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState(null);
  const [showAllCategories, setShowAllCategories] = useState(false);

  const [heroIndex, setHeroIndex] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);

  const loadBooks = useCallback(async (signal) => {
    setBooksLoading(true);
    setBooksError(null);
    try {
      const data = await searchBooks({ sort: 'newest', page: 0, size: 8 }, { signal });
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

  const loadCategories = useCallback(async (signal) => {
    setCategoriesLoading(true);
    setCategoriesError(null);
    try {
      const data = await getCategories({ signal });
      setCategories(Array.isArray(data) ? data : []);
    } catch (err) {
      if (err.name === 'AbortError') return;
      setCategoriesError(err.message || '');
    } finally {
      if (!signal?.aborted) {
        setCategoriesLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadBooks(controller.signal);
    loadCategories(controller.signal);
    return () => controller.abort();
  }, [loadBooks, loadCategories]);

  useEffect(() => {
    if (heroPaused) return undefined;
    const timer = window.setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [heroPaused]);

  const activeSlide = HERO_SLIDES[heroIndex];
  const visibleCategories = showAllCategories
    ? categories
    : categories.slice(0, INITIAL_CATEGORIES_COUNT);
  const hasMoreCategories = categories.length > INITIAL_CATEGORIES_COUNT;
  const recentStrip = books.slice(0, 5);

  return (
    <div className="flex flex-col gap-section">
      {/* Main 2-Column Discovery Layout */}
      <div className="flex items-start gap-gutter-xl">
        {/* Left Sidebar */}
        <aside
          aria-label={t('home.sidebar.ariaLabel')}
          className="w-56 shrink-0 hidden lg:flex flex-col gap-gutter-lg pt-1"
        >
          {/* Currently In Stock */}
          <div className="flex flex-col gap-gutter-sm">
            <h2 className="text-label-md text-on-surface uppercase tracking-wider">
              {t('home.sidebar.currentlyInStock')}
            </h2>
            <nav
              aria-label={t('home.sidebar.featuredCollectionsAria')}
              className="flex flex-col gap-2"
            >
              <Link
                to="/catalog?languages=FR&inStockOnly=true"
                className="text-body-md text-on-surface-variant hover:text-primary transition-colors duration-120"
              >
                {t('home.sidebar.frenchSelection')}
              </Link>
              <Link
                to="/catalog?languages=EN&inStockOnly=true"
                className="text-body-md text-on-surface-variant hover:text-primary transition-colors duration-120"
              >
                {t('home.sidebar.englishSelection')}
              </Link>
              <Link
                to="/catalog?languages=MA&inStockOnly=true"
                className="text-body-md text-on-surface-variant hover:text-primary transition-colors duration-120"
              >
                {t('home.sidebar.moroccanSelection')}
              </Link>
              <Link
                to="/catalog?languages=AR&inStockOnly=true"
                className="text-body-md text-on-surface-variant hover:text-primary transition-colors duration-120"
              >
                {t('home.sidebar.arabicSelection')}
              </Link>
            </nav>
          </div>

          <div className="h-px bg-outline-variant" />

          {/* Dynamic Categories from Backend API */}
          <div className="flex flex-col gap-gutter-sm">
            <h2 className="text-label-md text-on-surface uppercase tracking-wider">
              {t('home.sidebar.categories')}
            </h2>

            {categoriesLoading && (
              <div className="flex flex-col gap-2 animate-pulse" aria-busy="true">
                {Array.from({ length: 5 }).map((_, idx) => (
                  <div key={idx} className="h-4 w-4/5 rounded bg-surface-container" />
                ))}
              </div>
            )}

            {!categoriesLoading && categoriesError !== null && (
              <div className="flex flex-col gap-2">
                <p className="text-label-sm text-error">
                  {t('home.sidebar.categoriesError')}
                </p>
                <button
                  type="button"
                  onClick={() => loadCategories()}
                  className="text-label-sm text-primary hover:underline self-start"
                >
                  {t('common.retry')}
                </button>
              </div>
            )}

            {!categoriesLoading && categoriesError === null && categories.length === 0 && (
              <p className="text-label-sm text-on-surface-variant">
                {t('home.sidebar.categoriesEmpty')}
              </p>
            )}

            {!categoriesLoading && categoriesError === null && categories.length > 0 && (
              <>
                <nav
                  aria-label={t('home.sidebar.categoriesAria')}
                  className="flex flex-col gap-2"
                >
                  {visibleCategories.map((cat) => (
                    <Link
                      key={cat.id}
                      to={`/catalog?categorySlug=${encodeURIComponent(cat.slug)}`}
                      className="text-body-md text-on-surface-variant hover:text-primary transition-colors duration-120"
                    >
                      {cat.name}
                    </Link>
                  ))}
                </nav>

                {hasMoreCategories && (
                  <button
                    type="button"
                    onClick={() => setShowAllCategories((v) => !v)}
                    aria-expanded={showAllCategories}
                    className="inline-flex items-center gap-1.5 text-label-md text-primary hover:underline self-start mt-1"
                  >
                    {showAllCategories ? (
                      <>
                        <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>{t('home.sidebar.showFewerCategories')}</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>{t('home.sidebar.showMoreCategories')}</span>
                      </>
                    )}
                  </button>
                )}
              </>
            )}
          </div>

          <div className="h-px bg-outline-variant" />

          {/* Format Quick Links */}
          <nav
            aria-label={t('home.sidebar.browseByFormatAria')}
            className="flex flex-col gap-2.5"
          >
            <Link
              to="/catalog?formats=PAPERBACK"
              className="inline-flex items-center gap-2.5 text-body-md text-on-surface-variant hover:text-primary transition-colors duration-120"
            >
              <BookOpen className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
              <span>{t('home.sidebar.paperbackEditions')}</span>
            </Link>
            <Link
              to="/catalog?formats=POCKET"
              className="inline-flex items-center gap-2.5 text-body-md text-on-surface-variant hover:text-primary transition-colors duration-120"
            >
              <Tag className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
              <span>{t('home.sidebar.pocketEditions')}</span>
            </Link>
            <Link
              to="/catalog?sort=price_asc"
              className="inline-flex items-center gap-2.5 text-body-md text-primary hover:underline transition-colors duration-120"
            >
              <Tag className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
              <span>{t('home.sidebar.lowestPricesFirst')}</span>
            </Link>
          </nav>
        </aside>

        {/* Right Main Column */}
        <div className="flex-1 min-w-0 flex flex-col gap-gutter-xl">
          {/* Trending Tag Strip */}
          <div className="flex items-center gap-2 flex-wrap">
            {TRENDING_TAGS.map((tag) => (
              <Link
                key={tag.labelKey}
                to={tag.to}
                className="px-3 py-1 rounded-full bg-surface-container hover:bg-surface-variant text-label-sm text-on-surface transition-colors duration-120"
              >
                {t(tag.labelKey)}
              </Link>
            ))}
          </div>

          {/* 3-Slide Interactive Hero Carousel */}
          <section
            aria-label={t('home.hero.ariaLabel')}
            aria-roledescription="carousel"
            onMouseEnter={() => setHeroPaused(true)}
            onMouseLeave={() => setHeroPaused(false)}
            onFocus={() => setHeroPaused(true)}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) {
                setHeroPaused(false);
              }
            }}
            className="relative rounded-lg overflow-hidden bg-primary text-on-primary"
          >
            {/* Subtle editorial background accent */}
            <div
              className="pointer-events-none absolute -end-20 -top-24 w-72 h-72 rounded-full bg-primary-hover/60"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute end-24 -bottom-24 w-64 h-64 rounded-full bg-on-surface/15"
              aria-hidden="true"
            />

            <div className="relative z-10 min-h-[272px] p-6 sm:p-gutter-xl pb-16 sm:pb-gutter-xl flex flex-col justify-center items-start gap-gutter-sm">
              <span className="px-3 py-1 rounded-full bg-on-surface text-surface text-label-sm">
                {t(`home.hero.slides.${activeSlide.key}.badge`)}
              </span>
              <h1 className="text-display-lg-mobile sm:text-display-lg text-on-primary text-balance max-w-2xl">
                {t(`home.hero.slides.${activeSlide.key}.title`)}
              </h1>
              <p className="text-body-lg text-on-primary/95 max-w-xl">
                {t(`home.hero.slides.${activeSlide.key}.desc`)}
              </p>
              <Link
                to={activeSlide.ctaTo}
                className="mt-1 inline-block px-5 py-2.5 rounded bg-surface text-on-surface hover:bg-surface-container text-label-lg transition-colors duration-120"
              >
                {t(`home.hero.slides.${activeSlide.key}.cta`)}
              </Link>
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
                      className={`h-2 rounded-full transition-all duration-200 ${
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

          {/* Featured Books / Bestsellers Section */}
          <section
            id="featured-books"
            aria-labelledby="featured-heading"
            className="flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between gap-gutter-md">
              <h2
                id="featured-heading"
                className="px-4 py-1.5 rounded-full bg-primary text-on-primary text-label-md"
              >
                {t('home.featured.title')}
              </h2>
              <Link
                to="/catalog"
                className="inline-flex items-center gap-1 text-label-md text-on-surface hover:text-primary transition-colors duration-120"
              >
                <span>{t('common.seeAll')}</span>
                <ChevronRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
              </Link>
            </div>

            {booksLoading && <BookCardSkeleton count={8} />}

            {!booksLoading && booksError !== null && (
              <ErrorBanner
                title={t('home.featured.errorTitle')}
                message={booksError || t('home.featured.errorMessage')}
                onRetry={() => loadBooks()}
              />
            )}

            {!booksLoading && booksError === null && books.length === 0 && (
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

            {!booksLoading && booksError === null && books.length > 0 && (
              <div className="bg-surface-container rounded-lg p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
                {books.map((book) => (
                  <BookCard key={book.id} book={book} />
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Recently Added — See Books IRL (5-Column Strip, NO star ratings!) */}
      {!booksLoading && booksError === null && recentStrip.length > 0 && (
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

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-gutter-lg items-stretch">
            {recentStrip.map((book) => (
              <Link
                key={book.id}
                to={getBookPath(book)}
                className="group flex flex-col gap-2"
              >
                <div className="aspect-[3/4] rounded-md bg-surface-container p-3 flex items-center justify-center overflow-hidden">
                  <div className="w-full h-full rounded-sm overflow-hidden">
                    <BookCover
                      src={book.coverImageUrl}
                      alt={book.title}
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
            ))}
          </div>
        </section>
      )}

      {/* 3-Column Trust & Delivery Strip */}
      <section
        aria-label={t('home.trust.ariaLabel')}
        className="bg-surface-container rounded-lg py-7 px-6 grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-outline-variant"
      >
        <div className="flex items-start gap-4 pb-5 md:pb-0 md:pe-6">
          <div className="w-11 h-11 rounded-full bg-surface flex items-center justify-center shrink-0">
            <Truck className="w-[22px] h-[22px] text-primary" aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-1">
            <h3 className="text-title-md text-on-surface">
              {t('home.trust.deliveryTitle')}
            </h3>
            <p className="text-body-md text-on-surface-variant">
              {t('home.trust.deliveryDesc')}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-4 py-5 md:py-0 md:px-6">
          <div className="w-11 h-11 rounded-full bg-surface flex items-center justify-center shrink-0">
            <CreditCard className="w-[22px] h-[22px] text-secondary" aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-1">
            <h3 className="text-title-md text-on-surface">
              {t('home.trust.codTitle')}
            </h3>
            <p className="text-body-md text-on-surface-variant">
              {t('home.trust.codDesc')}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-4 pt-5 md:pt-0 md:ps-6">
          <div className="w-11 h-11 rounded-full bg-surface flex items-center justify-center shrink-0">
            <Camera className="w-[22px] h-[22px] text-on-surface" aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-1">
            <h3 className="text-title-md text-on-surface">
              {t('home.trust.photosTitle')}
            </h3>
            <p className="text-body-md text-on-surface-variant">
              {t('home.trust.photosDesc')}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
