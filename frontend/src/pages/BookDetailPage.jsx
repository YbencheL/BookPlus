import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronRight,
  Heart,
  Loader2,
  ShoppingBag,
  XCircle,
} from 'lucide-react';
import BookCover from '../components/BookCover.jsx';
import DeliveryEstimator from '../components/DeliveryEstimator.jsx';
import { EmptyState, ErrorBanner } from '../components/ErrorBanner.jsx';
import IrlGallery from '../components/IrlGallery.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useI18n } from '../context/I18nContext.jsx';
import {
  addToWishlist,
  getBookById,
  getBookByIsbn,
  getWishlist,
  removeFromWishlist,
  searchBooks,
} from '../lib/api.js';
import {
  formatCompactBadge,
  formatFormatLabel,
  formatIsbn10,
  formatIsbn13,
  formatLanguageLabel,
  formatMad,
  getBookPath,
  joinAuthors,
} from '../lib/format.js';

const KNOWN_LANG_KEYS = new Set(['en', 'fr', 'ar', 'ma']);
const KNOWN_FORMAT_KEYS = new Set(['PAPERBACK', 'HARDCOVER', 'POCKET']);

export default function BookDetailPage() {
  const { id, isbn } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useI18n();
  const { token, isAuthenticated } = useAuth();
  const { addItem } = useCart();
  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState(null);
  const [addingToCart, setAddingToCart] = useState(false);
  const [addedToCart, setAddedToCart] = useState(false);
  const [wishlisted, setWishlisted] = useState(false);
  const [wishlistBusy, setWishlistBusy] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [relatedBooks, setRelatedBooks] = useState([]);
  const addedTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (addedTimerRef.current) {
        window.clearTimeout(addedTimerRef.current);
      }
    };
  }, []);

  const loadBook = useCallback(
    async (signal) => {
      setLoading(true);
      setError(null);
      setNotFound(false);
      try {
        const result = isbn
          ? await getBookByIsbn(isbn, { signal })
          : await getBookById(id, { signal });
        setBook(result);
      } catch (err) {
        if (err.name === 'AbortError') return;
        if (err.status === 404) {
          setNotFound(true);
        } else {
          setError(err.message || '');
        }
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [id, isbn],
  );

  useEffect(() => {
    const controller = new AbortController();
    loadBook(controller.signal);
    return () => controller.abort();
  }, [loadBook]);

  useEffect(() => {
    const primaryAuthor = book?.authors?.[0]?.name;
    if (!book?.id || !primaryAuthor) {
      setRelatedBooks([]);
      return;
    }
    const controller = new AbortController();
    searchBooks({ author: primaryAuthor, size: 5 }, { signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted) return;
        const list = Array.isArray(res?.content) ? res.content : [];
        setRelatedBooks(list.filter((item) => item.id !== book.id).slice(0, 4));
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setRelatedBooks([]);
        }
      });
    return () => controller.abort();
  }, [book?.id, book?.authors]);

  useEffect(() => {
    if (!isAuthenticated || !token || !book?.id) {
      setWishlisted(false);
      return;
    }
    const controller = new AbortController();
    getWishlist(token, { signal: controller.signal })
      .then((list) => {
        if (!controller.signal.aborted) {
          setWishlisted(Array.isArray(list) && list.some((b) => b.id === book.id));
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [isAuthenticated, token, book?.id]);

  async function handleAddToCart() {
    if (!isAuthenticated) {
      navigate('/auth', { state: { from: location.pathname } });
      return;
    }
    setActionError(null);
    setAddingToCart(true);
    try {
      await addItem(book.id, 1);
      setAddedToCart(true);
      if (addedTimerRef.current) {
        window.clearTimeout(addedTimerRef.current);
      }
      addedTimerRef.current = window.setTimeout(() => setAddedToCart(false), 2200);
    } catch (err) {
      setActionError(err.message || t('common.somethingWentWrong'));
    } finally {
      setAddingToCart(false);
    }
  }

  async function handleToggleWishlist() {
    if (!isAuthenticated) {
      navigate('/auth', { state: { from: location.pathname } });
      return;
    }
    setActionError(null);
    setWishlistBusy(true);
    try {
      if (wishlisted) {
        await removeFromWishlist(token, book.id);
        setWishlisted(false);
      } else {
        await addToWishlist(token, book.id);
        setWishlisted(true);
      }
    } catch (err) {
      setActionError(err.message || t('common.somethingWentWrong'));
    } finally {
      setWishlistBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col gap-gutter-lg animate-pulse" aria-busy="true">
        <div className="h-4 w-56 rounded bg-surface-container" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl">
          <div className="lg:col-span-7 flex flex-col gap-4">
            <div className="aspect-[4/3] rounded-lg bg-surface-container" />
            <div className="grid grid-cols-5 gap-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="aspect-square rounded bg-surface-container" />
              ))}
            </div>
          </div>
          <div className="lg:col-span-5 flex flex-col gap-4">
            <div className="h-6 w-28 rounded-full bg-surface-container" />
            <div className="h-10 w-4/5 rounded bg-surface-variant" />
            <div className="h-5 w-40 rounded bg-surface-container" />
            <div className="h-40 w-full rounded-lg bg-surface-container" />
            <div className="h-44 w-full rounded-lg bg-surface-container" />
          </div>
        </div>
      </div>
    );
  }

  if (notFound) {
    return (
      <EmptyState
        title={t('bookDetail.notFoundTitle')}
        description={
          isbn
            ? t('bookDetail.notFoundIsbnDesc', { isbn })
            : t('bookDetail.notFoundDesc')
        }
        action={
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/catalog"
              className="px-5 py-2.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-label-md transition-colors duration-120"
            >
              {t('common.browseAllBooks')}
            </Link>
            <Link
              to="/"
              className="px-5 py-2.5 rounded bg-surface border border-outline-variant hover:bg-surface-variant text-on-surface text-label-md transition-colors duration-120"
            >
              {t('common.backToHome')}
            </Link>
          </div>
        }
      />
    );
  }

  if (error !== null || !book) {
    return (
      <ErrorBanner
        title={t('bookDetail.errorTitle')}
        message={error || t('bookDetail.errorMessage')}
        onRetry={() => loadBook()}
      />
    );
  }

  const authorLabel = joinAuthors(book.authors, t('common.unknownAuthor'));
  const firstAuthor = book.authors?.[0]?.name;
  const primaryCategory = book.categories?.[0];
  const langKey = String(book.language || '').toLowerCase();
  const languageLabel = KNOWN_LANG_KEYS.has(langKey)
    ? t(`language.${langKey}`)
    : formatLanguageLabel(book.language);
  const formatLabel = KNOWN_FORMAT_KEYS.has(book.format)
    ? t(`format.${book.format}`)
    : formatFormatLabel(book.format);

  const specs = [
    {
      label: t('bookDetail.specs.isbn13'),
      value: formatIsbn13(book.isbn13),
      tabular: true,
      ltr: true,
    },
    {
      label: t('bookDetail.specs.isbn10'),
      value: formatIsbn10(book.isbn10),
      tabular: true,
      ltr: true,
    },
    { label: t('bookDetail.specs.language'), value: languageLabel },
    { label: t('bookDetail.specs.format'), value: formatLabel },
    {
      label: t('bookDetail.specs.pageCount'),
      value: book.pageCount ? t('bookDetail.pagesValue', { count: book.pageCount }) : '—',
      tabular: true,
    },
    { label: t('bookDetail.specs.publisher'), value: book.publisher || '—' },
    {
      label: t('bookDetail.specs.publicationYear'),
      value: book.publicationYear ? String(book.publicationYear) : '—',
      tabular: true,
      ltr: true,
    },
    {
      label: t('bookDetail.specs.dimensions'),
      value: book.dimensions || '—',
      tabular: true,
      ltr: true,
    },
    {
      label: t('bookDetail.specs.weight'),
      value: book.weightGrams
        ? t('bookDetail.weightValue', { weight: book.weightGrams })
        : '—',
      tabular: true,
    },
  ];

  return (
    <div className="flex flex-col gap-section">
      {/* Breadcrumb */}
      <nav
        aria-label={t('bookDetail.breadcrumbAria')}
        className="flex items-center gap-2 text-on-surface-variant flex-wrap"
      >
        <Link to="/" className="text-label-md hover:text-primary transition-colors duration-120">
          {t('common.home')}
        </Link>
        <ChevronRight className="w-4 h-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
        {primaryCategory ? (
          <Link
            to={`/catalog?categorySlug=${encodeURIComponent(primaryCategory.slug)}`}
            className="text-label-md hover:text-primary transition-colors duration-120"
          >
            {primaryCategory.name}
          </Link>
        ) : (
          <Link
            to="/catalog"
            className="text-label-md hover:text-primary transition-colors duration-120"
          >
            {t('common.catalog')}
          </Link>
        )}
        <ChevronRight className="w-4 h-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
        <span className="text-label-md text-on-surface truncate" aria-current="page">
          {book.title}
        </span>
      </nav>

      {/* 2-Column Product Hero */}
      <section
        aria-label={t('bookDetail.overviewAria')}
        className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start"
      >
        {/* Left: Sticky IRL Photo Gallery + More From This Author */}
        <div className="lg:col-span-7 flex flex-col gap-gutter-lg lg:sticky lg:top-28">
          <IrlGallery
            images={book.images}
            coverImageUrl={book.coverImageUrl}
            title={book.title}
            author={authorLabel}
            language={book.language}
          />

          {firstAuthor && relatedBooks.length > 0 && (
            <section
              aria-labelledby="more-from-author-heading"
              className="bg-surface-container rounded-lg p-5 flex flex-col gap-gutter-md"
            >
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <h2
                  id="more-from-author-heading"
                  className="text-title-md text-on-surface"
                >
                  {t('bookDetail.moreFromAuthor', { author: firstAuthor })}
                </h2>
                <Link
                  to={`/catalog?author=${encodeURIComponent(firstAuthor)}`}
                  className="inline-flex items-center gap-1 text-label-md text-primary hover:underline"
                >
                  <span>{t('bookDetail.seeAllByAuthor', { author: firstAuthor })}</span>
                  <ChevronRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
                </Link>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {relatedBooks.map((item) => (
                  <Link
                    key={item.id}
                    to={getBookPath(item)}
                    className="group bg-surface rounded-md p-2.5 flex flex-col gap-2 border border-outline-variant/60 hover:border-primary/40 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-150"
                  >
                    <div className="relative aspect-[3/4] rounded bg-surface-container overflow-hidden">
                      <BookCover
                        src={item.coverImageUrl}
                        alt={item.title}
                        title={item.title}
                        language={item.language}
                        placeholderCompact
                        className="w-full h-full object-cover"
                      />
                      {item.format && (
                        <span className="absolute top-1.5 end-1.5 px-1.5 py-0.5 rounded bg-surface/90 text-on-surface text-[10px] font-semibold ring-1 ring-black/10">
                          {formatCompactBadge(item.format)}
                        </span>
                      )}
                    </div>
                    <p className="text-label-md text-on-surface group-hover:text-primary line-clamp-2 transition-colors duration-120">
                      {item.title}
                    </p>
                    <div className="flex items-center justify-between gap-1 mt-auto">
                      <span
                        className="text-label-sm font-semibold text-on-surface tabular-nums"
                        dir="ltr"
                      >
                        {formatMad(item.priceMad)}
                      </span>
                      {item.inStock && (
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-secondary shrink-0"
                          aria-label={t('common.inStock')}
                        />
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Right: Purchase & Specs Panel (NO star ratings or review counts!) */}
        <div className="lg:col-span-5 flex flex-col gap-gutter-lg">
          <div className="flex flex-col gap-gutter-sm">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full bg-surface-container border border-outline-variant text-label-md text-on-surface">
                {book.language}
              </span>
              <span className="text-label-md text-on-surface-variant">
                {formatLabel}
                {primaryCategory ? ` • ${primaryCategory.name}` : ''}
              </span>
            </div>

            <h1 className="text-display-lg-mobile sm:text-display-lg text-on-surface text-balance">
              {book.title}
            </h1>

            <div className="flex flex-wrap items-center gap-gutter-md">
              {firstAuthor ? (
                <Link
                  to={`/catalog?author=${encodeURIComponent(firstAuthor)}`}
                  className="text-body-lg text-primary hover:underline"
                >
                  {t('common.by')} {authorLabel}
                </Link>
              ) : (
                <span className="text-body-lg text-on-surface-variant">
                  {t('common.by')} {authorLabel}
                </span>
              )}
            </div>
          </div>

          {/* Price & Stock Readiness */}
          <div className="p-5 bg-surface border border-outline-variant rounded-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-md flex-wrap">
              <div className="flex items-baseline gap-2">
                <span className="text-headline-lg text-on-surface tabular-nums" dir="ltr">
                  {formatMad(book.priceMad)}
                </span>
                <span className="text-body-md text-on-surface-variant">
                  {t('common.taxIncluded')}
                </span>
              </div>

              {book.inStock ? (
                <span
                  role="status"
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="text-label-md">{t('common.inStockReady')}</span>
                </span>
              ) : (
                <span
                  role="status"
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container text-on-surface-variant"
                >
                  <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="text-label-md">{t('common.outOfStock')}</span>
                </span>
              )}
            </div>

            {/* Real Cart & Wishlist actions */}
            <div className="flex flex-col sm:flex-row gap-gutter-sm">
              <button
                type="button"
                onClick={handleAddToCart}
                disabled={!book.inStock || addingToCart}
                className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 rounded bg-primary hover:bg-primary-hover text-on-primary disabled:bg-primary/50 disabled:cursor-not-allowed transition-colors duration-120"
              >
                {addingToCart ? (
                  <Loader2 className="w-5 h-5 shrink-0 animate-spin" aria-hidden="true" />
                ) : addedToCart ? (
                  <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                ) : (
                  <ShoppingBag className="w-5 h-5 shrink-0" aria-hidden="true" />
                )}
                <span className="text-label-lg">
                  {!book.inStock
                    ? t('common.outOfStock')
                    : addingToCart
                      ? t('bookDetail.addingToCart')
                      : addedToCart
                        ? t('bookDetail.addedToCart')
                        : t('bookDetail.addToCart')}
                </span>
              </button>

              <button
                type="button"
                onClick={handleToggleWishlist}
                disabled={wishlistBusy}
                aria-pressed={wishlisted}
                className={`inline-flex items-center justify-center gap-2 px-5 py-3 rounded border transition-colors duration-120 disabled:opacity-60 ${
                  wishlisted
                    ? 'bg-primary-container border-primary text-primary'
                    : 'bg-surface border-outline-variant hover:bg-surface-container text-on-surface'
                }`}
              >
                <Heart
                  className={`w-5 h-5 shrink-0 ${wishlisted ? 'fill-current' : ''}`}
                  aria-hidden="true"
                />
                <span className="text-label-lg">
                  {wishlisted ? t('bookDetail.savedInWishlist') : t('bookDetail.saveToWishlist')}
                </span>
              </button>
            </div>
            {actionError && (
              <p role="alert" className="text-label-sm text-error">
                {actionError}
              </p>
            )}
            {!isAuthenticated && (
              <p className="text-label-sm text-on-surface-variant">
                {t('bookDetail.signInToBuy')}
              </p>
            )}
          </div>

          {/* City Delivery Estimator */}
          <DeliveryEstimator />

          {/* Physical Specifications Grid */}
          <section
            aria-labelledby="specs-heading"
            className="bg-surface border border-outline-variant rounded-lg p-5 flex flex-col gap-gutter-md"
          >
            <h2 id="specs-heading" className="text-title-md text-on-surface">
              {t('bookDetail.specsHeading')}
            </h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-gutter-lg gap-y-gutter-md">
              {specs.map((spec) => (
                <div key={spec.label} className="flex flex-col gap-0.5 min-w-0">
                  <dt className="text-label-sm text-on-surface-variant">{spec.label}</dt>
                  <dd
                    dir={spec.ltr ? 'ltr' : undefined}
                    className={`text-body-md text-on-surface ${
                      spec.tabular ? 'tabular-nums break-keep' : 'break-words'
                    } ${spec.ltr ? 'text-start' : ''}`}
                  >
                    {spec.value}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </section>

      {/* Below the Fold: Full Synopsis ONLY */}
      <section
        aria-labelledby="synopsis-heading"
        className="pt-gutter-xl border-t border-outline-variant flex flex-col gap-gutter-md max-w-3xl"
      >
        <h2 id="synopsis-heading" className="text-headline-md text-on-surface">
          {t('bookDetail.synopsisHeading')}
        </h2>
        {book.synopsis ? (
          <div className="flex flex-col gap-3">
            {book.synopsis
              .split(/\n+/)
              .map((para) => para.trim())
              .filter(Boolean)
              .map((para, idx) => (
                <p
                  key={idx}
                  className={`text-body-lg max-w-prose text-pretty ${
                    idx === 0 ? 'text-on-surface' : 'text-on-surface-variant'
                  }`}
                >
                  {para}
                </p>
              ))}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-body-lg text-on-surface max-w-prose text-pretty">
              {t('bookDetail.synopsisFallbackIntro', {
                title: book.title,
                author: authorLabel,
                format: formatLabel,
                language: languageLabel,
                publisherPart: book.publisher
                  ? t('bookDetail.synopsisFallbackPublisher', { publisher: book.publisher })
                  : '',
                yearPart: book.publicationYear
                  ? t('bookDetail.synopsisFallbackYear', { year: book.publicationYear })
                  : '',
                pagesPart: book.pageCount
                  ? t('bookDetail.synopsisFallbackPages', { count: book.pageCount })
                  : '',
              })}
            </p>
            <p className="text-body-lg text-on-surface-variant max-w-prose text-pretty">
              {t('bookDetail.synopsisFallbackDetails')}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
