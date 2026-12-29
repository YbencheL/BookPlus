import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, SlidersHorizontal, X } from 'lucide-react';
import BookCard from '../components/BookCard.jsx';
import BookCardSkeleton from '../components/BookCardSkeleton.jsx';
import { EmptyState, ErrorBanner } from '../components/ErrorBanner.jsx';
import { useI18n } from '../context/I18nContext.jsx';
import { getCategories, searchBooks } from '../lib/api.js';
import {
  FORMAT_OPTIONS,
  LANGUAGE_OPTIONS,
  SORT_OPTIONS,
  formatFormatLabel,
  formatLanguageLabel,
} from '../lib/format.js';

const PAGE_SIZE = 20;
const KNOWN_LANG_KEYS = new Set(['en', 'fr', 'ar', 'ma']);
const KNOWN_FORMAT_KEYS = new Set(['PAPERBACK', 'HARDCOVER', 'POCKET']);

export default function CatalogPage() {
  const { locale, t } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const q = searchParams.get('q') || '';
  const languages = searchParams.getAll('languages');
  const formats = searchParams.getAll('formats');
  const categoryId = searchParams.get('categoryId') || '';
  const categorySlug = searchParams.get('categorySlug') || '';
  const minPrice = searchParams.get('minPrice') || '';
  const maxPrice = searchParams.get('maxPrice') || '';
  const inStockOnly = searchParams.get('inStockOnly') === 'true';
  const sort = searchParams.get('sort') || 'newest';

  const [minDraft, setMinDraft] = useState(minPrice);
  const [maxDraft, setMaxDraft] = useState(maxPrice);
  const [priceErrorKey, setPriceErrorKey] = useState('');

  const [categories, setCategories] = useState([]);
  const [data, setData] = useState({
    content: [],
    page: 0,
    size: PAGE_SIZE,
    totalElements: 0,
    totalPages: 0,
    last: true,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const getLanguageLabel = useCallback(
    (code) => {
      const key = String(code || '').toLowerCase();
      return KNOWN_LANG_KEYS.has(key) ? t(`language.${key}`) : formatLanguageLabel(code);
    },
    [t],
  );

  const getFormatLabel = useCallback(
    (code) =>
      KNOWN_FORMAT_KEYS.has(code) ? t(`format.${code}`) : formatFormatLabel(code),
    [t],
  );

  useEffect(() => {
    setMinDraft(minPrice);
    setMaxDraft(maxPrice);
    setPriceErrorKey('');
  }, [minPrice, maxPrice]);

  useEffect(() => {
    const controller = new AbortController();
    getCategories({ signal: controller.signal })
      .then((list) => setCategories(Array.isArray(list) ? list : []))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const queryKey = searchParams.toString();

  const fetchResults = useCallback(
    async (signal) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams(queryKey);
        const result = await searchBooks(
          {
            q: params.get('q') || undefined,
            languages: params.getAll('languages'),
            formats: params.getAll('formats'),
            categoryId: params.get('categoryId') || undefined,
            categorySlug: params.get('categorySlug') || undefined,
            minPrice: params.get('minPrice') || undefined,
            maxPrice: params.get('maxPrice') || undefined,
            inStockOnly: params.get('inStockOnly') === 'true' ? true : undefined,
            sort: params.get('sort') || 'newest',
            page: Math.max(Number.parseInt(params.get('page') || '0', 10) || 0, 0),
            size: PAGE_SIZE,
          },
          { signal },
        );
        setData({
          content: Array.isArray(result?.content) ? result.content : [],
          page: result?.page ?? 0,
          size: result?.size ?? PAGE_SIZE,
          totalElements: result?.totalElements ?? 0,
          totalPages: result?.totalPages ?? 0,
          last: result?.last ?? true,
        });
      } catch (err) {
        if (err.name === 'AbortError') return;
        setError(err.message || '');
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [queryKey],
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchResults(controller.signal);
    return () => controller.abort();
  }, [fetchResults]);

  function updateParams(mutator) {
    const next = new URLSearchParams(searchParams);
    mutator(next);
    setSearchParams(next);
  }

  function toggleMultiValue(key, value) {
    updateParams((next) => {
      const current = next.getAll(key);
      next.delete(key);
      if (current.includes(value)) {
        current.filter((v) => v !== value).forEach((v) => next.append(key, v));
      } else {
        [...current, value].forEach((v) => next.append(key, v));
      }
      next.delete('page');
    });
  }

  function handlePriceSubmit(event) {
    event.preventDefault();
    const minNum = minDraft.trim() === '' ? null : Number(minDraft);
    const maxNum = maxDraft.trim() === '' ? null : Number(maxDraft);
    if ((minNum !== null && minNum < 0) || (maxNum !== null && maxNum < 0)) {
      setPriceErrorKey('catalog.priceNegativeError');
      return;
    }
    if (minNum !== null && maxNum !== null && minNum > maxNum) {
      setPriceErrorKey('catalog.priceRangeError');
      return;
    }
    setPriceErrorKey('');
    updateParams((next) => {
      if (minDraft.trim()) next.set('minPrice', minDraft.trim());
      else next.delete('minPrice');
      if (maxDraft.trim()) next.set('maxPrice', maxDraft.trim());
      else next.delete('maxPrice');
      next.delete('page');
    });
  }

  function clearAllFilters() {
    const next = new URLSearchParams();
    if (sort && sort !== 'newest') next.set('sort', sort);
    setSearchParams(next);
  }

  const categoryNameBySlug = useMemo(() => {
    const map = new Map();
    categories.forEach((c) => map.set(c.slug, c.name));
    return map;
  }, [categories]);

  const categoryNameById = useMemo(() => {
    const map = new Map();
    categories.forEach((c) => map.set(String(c.id), c.name));
    return map;
  }, [categories]);

  const activeChips = [];
  if (q) {
    activeChips.push({
      key: `q-${q}`,
      label: t('catalog.chipQuery', { query: q }),
      isPrimary: true,
      onRemove: () =>
        updateParams((next) => {
          next.delete('q');
          next.delete('page');
        }),
    });
  }
  languages.forEach((lang) => {
    activeChips.push({
      key: `lang-${lang}`,
      label: getLanguageLabel(lang),
      onRemove: () => toggleMultiValue('languages', lang),
    });
  });
  formats.forEach((fmt) => {
    activeChips.push({
      key: `fmt-${fmt}`,
      label: getFormatLabel(fmt),
      onRemove: () => toggleMultiValue('formats', fmt),
    });
  });
  if (categorySlug) {
    activeChips.push({
      key: `slug-${categorySlug}`,
      label: t('catalog.chipCategory', {
        category: categoryNameBySlug.get(categorySlug) || categorySlug,
      }),
      onRemove: () =>
        updateParams((next) => {
          next.delete('categorySlug');
          next.delete('page');
        }),
    });
  }
  if (categoryId) {
    activeChips.push({
      key: `cat-${categoryId}`,
      label: t('catalog.chipCategory', {
        category: categoryNameById.get(categoryId) || `#${categoryId}`,
      }),
      onRemove: () =>
        updateParams((next) => {
          next.delete('categoryId');
          next.delete('page');
        }),
    });
  }
  if (inStockOnly) {
    activeChips.push({
      key: 'stock',
      label: t('catalog.inStockOnly'),
      onRemove: () =>
        updateParams((next) => {
          next.delete('inStockOnly');
          next.delete('page');
        }),
    });
  }
  if (minPrice || maxPrice) {
    const label =
      minPrice && maxPrice
        ? t('catalog.chipPriceBoth', { min: minPrice, max: maxPrice })
        : minPrice
          ? t('catalog.chipPriceMin', { min: minPrice })
          : t('catalog.chipPriceMax', { max: maxPrice });
    activeChips.push({
      key: 'price',
      label,
      onRemove: () =>
        updateParams((next) => {
          next.delete('minPrice');
          next.delete('maxPrice');
          next.delete('page');
        }),
    });
  }

  const heading = q
    ? t('catalog.headingSearch', { query: q })
    : categorySlug
      ? categoryNameBySlug.get(categorySlug) ||
        categorySlug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
      : categoryId
        ? categoryNameById.get(categoryId) ||
          t('catalog.chipCategory', { category: `#${categoryId}` })
        : languages.length === 1
          ? t('catalog.headingLanguage', { language: getLanguageLabel(languages[0]) })
          : t('catalog.headingAll');

  const filterPanel = (
    <div className="bg-surface-container rounded-lg p-gutter-md flex flex-col gap-gutter-md">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-label-md text-on-surface uppercase tracking-wider">
          {t('catalog.filterResultsHeading')}
        </h2>
        {activeChips.length > 0 && (
          <button
            type="button"
            onClick={clearAllFilters}
            className="text-label-sm text-primary hover:underline"
          >
            {t('common.clearAll')}
          </button>
        )}
      </div>

      {/* Language */}
      <div className="flex flex-col gap-2">
        <h3 className="text-label-md text-on-surface">{t('catalog.languageHeading')}</h3>
        {LANGUAGE_OPTIONS.map((opt) => (
          <label key={opt.value} className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={languages.includes(opt.value)}
              onChange={() => toggleMultiValue('languages', opt.value)}
              className="w-4 h-4 accent-primary rounded-sm cursor-pointer"
            />
            <span className="text-body-md text-on-surface">
              {getLanguageLabel(opt.value)}
              {opt.value === 'AR' && locale !== 'ar' && (
                <span className="text-on-surface-variant ms-1">({opt.nativeLabel})</span>
              )}
            </span>
          </label>
        ))}
      </div>

      <div className="h-px bg-outline-variant" />

      {/* Availability */}
      <div className="flex flex-col gap-2">
        <h3 className="text-label-md text-on-surface">
          {t('catalog.availabilityHeading')}
        </h3>
        <label className="flex items-center justify-between cursor-pointer">
          <span className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) =>
                updateParams((next) => {
                  if (e.target.checked) next.set('inStockOnly', 'true');
                  else next.delete('inStockOnly');
                  next.delete('page');
                })
              }
              className="w-4 h-4 accent-secondary rounded-sm cursor-pointer"
            />
            <span className="text-body-md text-on-surface">{t('catalog.inStockOnly')}</span>
          </span>
          <span className="w-2 h-2 rounded-full bg-secondary" aria-hidden="true" />
        </label>
      </div>

      <div className="h-px bg-outline-variant" />

      {/* Format */}
      <div className="flex flex-col gap-2">
        <h3 className="text-label-md text-on-surface">{t('catalog.formatHeading')}</h3>
        {FORMAT_OPTIONS.map((opt) => (
          <label key={opt.value} className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={formats.includes(opt.value)}
              onChange={() => toggleMultiValue('formats', opt.value)}
              className="w-4 h-4 accent-primary rounded-sm cursor-pointer"
            />
            <span className="text-body-md text-on-surface">
              {getFormatLabel(opt.value)}
            </span>
          </label>
        ))}
      </div>

      <div className="h-px bg-outline-variant" />

      {/* Price Range (MAD) */}
      <form onSubmit={handlePriceSubmit} className="flex flex-col gap-2">
        <h3 className="text-label-md text-on-surface">
          {t('catalog.priceRangeHeading')}
        </h3>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="min-price" className="sr-only">
              {t('catalog.minPriceLabel')}
            </label>
            <input
              id="min-price"
              type="number"
              min="0"
              step="1"
              inputMode="decimal"
              value={minDraft}
              onChange={(e) => setMinDraft(e.target.value)}
              placeholder={t('catalog.minPlaceholder')}
              className="w-full px-2.5 py-2 rounded bg-surface border border-outline-variant text-body-md text-on-surface tabular-nums focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
          <div>
            <label htmlFor="max-price" className="sr-only">
              {t('catalog.maxPriceLabel')}
            </label>
            <input
              id="max-price"
              type="number"
              min="0"
              step="1"
              inputMode="decimal"
              value={maxDraft}
              onChange={(e) => setMaxDraft(e.target.value)}
              placeholder={t('catalog.maxPlaceholder')}
              className="w-full px-2.5 py-2 rounded bg-surface border border-outline-variant text-body-md text-on-surface tabular-nums focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>
        {priceErrorKey && (
          <p className="text-label-sm text-error" role="alert">
            {t(priceErrorKey)}
          </p>
        )}
        <button
          type="submit"
          className="w-full py-2 rounded bg-on-surface hover:bg-primary text-surface text-label-md transition-colors duration-120"
        >
          {t('catalog.applyPrice')}
        </button>
      </form>

      {/* Categories from API */}
      {categories.length > 0 && (
        <>
          <div className="h-px bg-outline-variant" />
          <div className="flex flex-col gap-2">
            <h3 className="text-label-md text-on-surface">
              {t('catalog.categoryHeading')}
            </h3>
            <div className="flex flex-col gap-1.5 max-h-56 overflow-y-auto pe-1">
              {categories.map((cat) => {
                const active =
                  categorySlug === cat.slug || categoryId === String(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() =>
                      updateParams((next) => {
                        next.delete('categoryId');
                        if (active) next.delete('categorySlug');
                        else next.set('categorySlug', cat.slug);
                        next.delete('page');
                      })
                    }
                    className={`text-start text-body-md px-2 py-1 rounded transition-colors duration-120 ${
                      active
                        ? 'bg-primary text-on-primary font-medium'
                        : 'text-on-surface-variant hover:bg-surface hover:text-primary'
                    }`}
                  >
                    {cat.name}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );

  const prevPage = Math.max(data.page - 1, 0);
  const nextPage = Math.min(data.page + 1, Math.max(data.totalPages - 1, 0));

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Results Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md pb-4 border-b border-outline-variant">
        <div className="flex flex-col gap-1">
          <h1 className="text-headline-md text-on-surface">{heading}</h1>
          <p className="text-body-md text-on-surface-variant tabular-nums">
            {loading
              ? t('catalog.loadingCount')
              : error !== null
                ? t('catalog.errorCount')
                : data.totalElements === 1
                  ? t('catalog.showingCountOne', {
                      shown: data.content.length,
                      total: data.totalElements,
                    })
                  : t('catalog.showingCountOther', {
                      shown: data.content.length,
                      total: data.totalElements,
                    })}
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            className="lg:hidden inline-flex items-center gap-2 px-3.5 py-2 rounded bg-surface-container border border-outline-variant text-label-md text-on-surface"
          >
            <SlidersHorizontal className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {activeChips.length > 0
                ? t('catalog.filtersButtonCount', { count: activeChips.length })
                : t('catalog.filtersButton')}
            </span>
          </button>

          <div className="flex items-center gap-2">
            <label htmlFor="sort-select" className="text-label-md text-on-surface-variant">
              {t('catalog.sortBy')}
            </label>
            <select
              id="sort-select"
              value={sort}
              onChange={(e) =>
                updateParams((next) => {
                  next.set('sort', e.target.value);
                  next.delete('page');
                })
              }
              className="px-3 py-2 rounded bg-surface border border-outline-variant text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {t(`sort.${opt.value}`)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Collapsible Mobile Filters */}
      {mobileFiltersOpen && <div className="lg:hidden">{filterPanel}</div>}

      <div className="flex items-start gap-gutter-xl">
        {/* Desktop Sidebar */}
        <aside
          aria-label={t('catalog.filtersAria')}
          className="w-60 shrink-0 hidden lg:block"
        >
          {filterPanel}
        </aside>

        {/* Results Column */}
        <div className="flex-1 min-w-0 flex flex-col gap-gutter-md">
          {/* Active Removable Filter Chips */}
          {activeChips.length > 0 && (
            <div
              className="flex items-center gap-2 flex-wrap"
              aria-label={t('catalog.activeFiltersAria')}
            >
              {activeChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={chip.onRemove}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-label-sm transition-colors duration-120 ${
                    chip.isPrimary
                      ? 'bg-primary-container text-on-primary-container hover:bg-error/15'
                      : 'bg-surface-container text-on-surface hover:bg-surface-variant'
                  }`}
                  aria-label={t('catalog.removeFilterAria', { label: chip.label })}
                >
                  <span>{chip.label}</span>
                  <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}

          {loading && <BookCardSkeleton count={8} />}

          {!loading && error !== null && (
            <ErrorBanner
              title={t('catalog.errorTitle')}
              message={error || t('catalog.errorMessage')}
              onRetry={() => fetchResults()}
            />
          )}

          {!loading && error === null && data.content.length === 0 && (
            <EmptyState
              title={t('catalog.emptyTitle')}
              description={t('catalog.emptyDesc')}
              action={
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="px-5 py-2.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-label-md transition-colors duration-120"
                >
                  {t('common.clearFilters')}
                </button>
              }
            />
          )}

          {!loading && error === null && data.content.length > 0 && (
            <>
              <div className="bg-surface-container rounded-lg p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
                {data.content.map((book) => (
                  <BookCard key={book.id} book={book} />
                ))}
              </div>

              {/* Pagination */}
              {data.totalPages > 1 && (
                <nav
                  aria-label={t('catalog.paginationAria')}
                  className="flex items-center justify-between gap-4 pt-2 flex-wrap"
                >
                  <p className="text-body-md text-on-surface-variant tabular-nums">
                    {t('catalog.pageOf', {
                      current: data.page + 1,
                      total: data.totalPages,
                    })}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={data.page <= 0}
                      onClick={() =>
                        updateParams((next) => {
                          next.set('page', String(prevPage));
                        })
                      }
                      className="inline-flex items-center gap-1 px-3.5 py-2 rounded bg-surface border border-outline-variant text-label-md text-on-surface hover:bg-surface-container disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-120"
                    >
                      <ChevronLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
                      <span>{t('common.previous')}</span>
                    </button>
                    <button
                      type="button"
                      disabled={data.last || data.page + 1 >= data.totalPages}
                      onClick={() =>
                        updateParams((next) => {
                          next.set('page', String(nextPage));
                        })
                      }
                      className="inline-flex items-center gap-1 px-3.5 py-2 rounded bg-surface border border-outline-variant text-label-md text-on-surface hover:bg-surface-container disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-120"
                    >
                      <span>{t('common.next')}</span>
                      <ChevronRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
                    </button>
                  </div>
                </nav>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
