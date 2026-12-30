import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronDown, SlidersHorizontal, X } from 'lucide-react';
import BookCard from '../components/BookCard.jsx';
import BookCardSkeleton from '../components/BookCardSkeleton.jsx';
import { EmptyState, ErrorBanner } from '../components/ErrorBanner.jsx';
import LoadMoreBar from '../components/LoadMoreBar.jsx';
import { useI18n } from '../context/I18nContext.jsx';
import { getAuthors, getCategories, searchBooks } from '../lib/api.js';
import {
  FORMAT_OPTIONS,
  LANGUAGE_OPTIONS,
  SORT_OPTIONS,
  formatFormatLabel,
  formatLanguageLabel,
} from '../lib/format.js';

const PAGE_SIZE = 30;
const KNOWN_LANG_KEYS = new Set(['en', 'fr', 'ar', 'ma']);
const KNOWN_FORMAT_KEYS = new Set(['PAPERBACK', 'HARDCOVER', 'POCKET']);

function buildSearchFilters(paramsString, page) {
  const params = new URLSearchParams(paramsString);
  return {
    q: params.get('q') || undefined,
    author: params.get('author') || undefined,
    languages: params.getAll('languages'),
    formats: params.getAll('formats'),
    categoryId: params.get('categoryId') || undefined,
    categorySlug: params.get('categorySlug') || undefined,
    minPrice: params.get('minPrice') || undefined,
    maxPrice: params.get('maxPrice') || undefined,
    inStockOnly: params.get('inStockOnly') === 'true' ? true : undefined,
    sort: params.get('sort') || 'newest',
    page,
    size: PAGE_SIZE,
  };
}

function getAuthorName(entry) {
  if (typeof entry === 'string') return entry;
  return entry?.name || entry?.authorName || '';
}

function appendUniqueBooks(prevBooks, nextBooks) {
  const seen = new Set(prevBooks.map((item) => item?.id).filter((id) => id !== undefined && id !== null));
  const uniqueAdditions = nextBooks.filter((item) => {
    if (item?.id === undefined || item?.id === null) return true;
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
  return [...prevBooks, ...uniqueAdditions];
}

export default function CatalogPage() {
  const { locale, t } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const q = searchParams.get('q') || '';
  const author = searchParams.get('author') || '';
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
  const [authors, setAuthors] = useState([]);
  const [authorsLoading, setAuthorsLoading] = useState(false);
  const [authorSearch, setAuthorSearch] = useState('');
  const [categorySearch, setCategorySearch] = useState('');
  const [authorOpen, setAuthorOpen] = useState(() => Boolean(author));
  const [categoryOpen, setCategoryOpen] = useState(() =>
    Boolean(categorySlug || categoryId),
  );

  useEffect(() => {
    if (author) setAuthorOpen(true);
  }, [author]);

  useEffect(() => {
    if (categorySlug || categoryId) setCategoryOpen(true);
  }, [categorySlug, categoryId]);

  const filteredCategories = useMemo(() => {
    const q = categorySearch.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter((cat) => String(cat.name || '').toLowerCase().includes(q));
  }, [categories, categorySearch]);
  const [books, setBooks] = useState([]);
  const [currentPage, setCurrentPage] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const [loadMoreError, setLoadMoreError] = useState(null);

  const loadMoreAbortRef = useRef(null);
  const requestSeqRef = useRef(0);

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

  useEffect(() => {
    const controller = new AbortController();
    const trimmed = authorSearch.trim();
    const delayMs = trimmed ? 200 : 0;

    const timer = window.setTimeout(async () => {
      setAuthorsLoading(true);
      try {
        const list = await getAuthors({
          q: trimmed || undefined,
          limit: 20,
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          setAuthors(Array.isArray(list) ? list : []);
        }
      } catch (err) {
        if (err.name === 'AbortError') return;
        if (!controller.signal.aborted) {
          setAuthors([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setAuthorsLoading(false);
        }
      }
    }, delayMs);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [authorSearch]);

  const filterKey = useMemo(() => {
    const params = new URLSearchParams(searchParams);
    params.delete('page');
    return params.toString();
  }, [searchParams]);

  const activeFilterKeyRef = useRef(filterKey);

  const fetchResults = useCallback(
    async (signal) => {
      loadMoreAbortRef.current?.abort();
      loadMoreAbortRef.current = null;
      const seq = requestSeqRef.current + 1;
      requestSeqRef.current = seq;
      activeFilterKeyRef.current = filterKey;

      setLoading(true);
      setLoadingMore(false);
      setError(null);
      setLoadMoreError(null);
      setBooks([]);
      setCurrentPage(0);
      setTotalElements(0);
      setHasNext(false);

      try {
        const result = await searchBooks(buildSearchFilters(filterKey, 0), { signal });
        if (signal?.aborted || seq !== requestSeqRef.current) return;
        const items = Array.isArray(result?.content) ? result.content : [];
        setBooks(items);
        setCurrentPage(result?.page ?? 0);
        setTotalElements(result?.totalElements ?? items.length);
        setHasNext(Boolean(result?.hasNext ?? !(result?.last ?? true)));
      } catch (err) {
        if (err.name === 'AbortError' || seq !== requestSeqRef.current) return;
        setError(err.message || '');
      } finally {
        if (!signal?.aborted && seq === requestSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [filterKey],
  );

  const handleLoadMore = useCallback(async () => {
    if (loading || loadingMore || !hasNext) return;

    loadMoreAbortRef.current?.abort();
    const controller = new AbortController();
    loadMoreAbortRef.current = controller;

    const seq = requestSeqRef.current;
    const expectedFilterKey = filterKey;
    const nextPage = currentPage + 1;

    setLoadingMore(true);
    setLoadMoreError(null);

    try {
      const result = await searchBooks(buildSearchFilters(expectedFilterKey, nextPage), {
        signal: controller.signal,
      });
      if (
        controller.signal.aborted ||
        seq !== requestSeqRef.current ||
        activeFilterKeyRef.current !== expectedFilterKey
      ) {
        return;
      }
      const nextItems = Array.isArray(result?.content) ? result.content : [];
      setBooks((prev) => appendUniqueBooks(prev, nextItems));
      setCurrentPage(result?.page ?? nextPage);
      setTotalElements((prev) => result?.totalElements ?? prev);
      setHasNext(Boolean(result?.hasNext ?? !(result?.last ?? true)));
    } catch (err) {
      if (err.name === 'AbortError' || seq !== requestSeqRef.current) return;
      setLoadMoreError(err.message || '');
    } finally {
      if (loadMoreAbortRef.current === controller) {
        loadMoreAbortRef.current = null;
      }
      if (!controller.signal.aborted && seq === requestSeqRef.current) {
        setLoadingMore(false);
      }
    }
  }, [loading, loadingMore, hasNext, filterKey, currentPage]);

  useEffect(() => {
    const controller = new AbortController();
    fetchResults(controller.signal);
    return () => {
      controller.abort();
      loadMoreAbortRef.current?.abort();
      loadMoreAbortRef.current = null;
    };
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
  if (author) {
    activeChips.push({
      key: `author-${author}`,
      label: t('catalog.chipAuthor', { author }),
      onRemove: () =>
        updateParams((next) => {
          next.delete('author');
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
        : author
          ? author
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

      <div className="h-px bg-outline-variant" />

      {/* Author Filter (collapsed by default unless active) */}
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={() => setAuthorOpen((prev) => !prev)}
          aria-expanded={authorOpen}
          className="flex items-center justify-between gap-2 w-full py-0.5 text-start group"
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            <span className="text-label-md text-on-surface group-hover:text-primary transition-colors duration-120">
              {t('catalog.authorHeading')}
            </span>
            {author && (
              <span className="px-2 py-0.5 rounded-full bg-primary-container text-primary text-[11px] font-semibold truncate max-w-[120px]">
                {author}
              </span>
            )}
          </span>
          <ChevronDown
            className={`w-4 h-4 text-on-surface-variant shrink-0 transition-transform duration-150 ${
              authorOpen ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>

        {authorOpen && (
          <div className="flex flex-col gap-2 pt-1">
            {author && (
              <button
                type="button"
                onClick={() =>
                  updateParams((next) => {
                    next.delete('author');
                    next.delete('page');
                  })
                }
                className="self-start text-label-sm text-primary hover:underline"
              >
                {t('catalog.allAuthors')}
              </button>
            )}
            <div className="relative">
              <label htmlFor="author-filter-search" className="sr-only">
                {t('catalog.authorSearchPlaceholder')}
              </label>
              <input
                id="author-filter-search"
                type="search"
                value={authorSearch}
                onChange={(e) => setAuthorSearch(e.target.value)}
                placeholder={t('catalog.authorSearchPlaceholder')}
                className="w-full px-2.5 py-1.5 rounded bg-surface border border-outline-variant text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <div className="flex flex-col gap-1 max-h-48 overflow-y-auto pe-1">
              {authorsLoading && authors.length === 0 ? (
                <p className="text-label-sm text-on-surface-variant px-1 py-1">
                  {t('common.loading')}
                </p>
              ) : authors.length === 0 ? (
                <p className="text-label-sm text-on-surface-variant px-1 py-1">
                  {t('catalog.noAuthorsFound')}
                </p>
              ) : (
                authors.map((entry, idx) => {
                  const name = getAuthorName(entry);
                  if (!name) return null;
                  const active = author.toLowerCase() === name.toLowerCase();
                  const key = (typeof entry === 'object' && entry?.id) || `${name}-${idx}`;
                  const count =
                    typeof entry === 'object'
                      ? entry?.bookCount ?? entry?.count ?? null
                      : null;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() =>
                        updateParams((next) => {
                          if (active) next.delete('author');
                          else next.set('author', name);
                          next.delete('page');
                        })
                      }
                      className={`flex items-center justify-between gap-2 text-start text-body-md px-2 py-1 rounded transition-colors duration-120 ${
                        active
                          ? 'bg-primary text-on-primary font-medium'
                          : 'text-on-surface-variant hover:bg-surface hover:text-primary'
                      }`}
                    >
                      <span className="truncate">{name}</span>
                      {typeof count === 'number' && (
                        <span
                          className={`text-label-sm tabular-nums shrink-0 ${
                            active ? 'text-on-primary/80' : 'text-on-surface-variant'
                          }`}
                        >
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {/* Categories from API (collapsed by default unless active) */}
      {categories.length > 0 && (
        <>
          <div className="h-px bg-outline-variant" />
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => setCategoryOpen((prev) => !prev)}
              aria-expanded={categoryOpen}
              className="flex items-center justify-between gap-2 w-full py-0.5 text-start group"
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <span className="text-label-md text-on-surface group-hover:text-primary transition-colors duration-120">
                  {t('catalog.categoryHeading')}
                </span>
                {(categorySlug || categoryId) && (
                  <span className="w-2 h-2 rounded-full bg-primary shrink-0" aria-hidden="true" />
                )}
              </span>
              <ChevronDown
                className={`w-4 h-4 text-on-surface-variant shrink-0 transition-transform duration-150 ${
                  categoryOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {categoryOpen && (
              <div className="flex flex-col gap-2 pt-1">
                <div className="relative">
                  <label htmlFor="category-filter-search" className="sr-only">
                    {t('catalog.categorySearchPlaceholder')}
                  </label>
                  <input
                    id="category-filter-search"
                    type="search"
                    value={categorySearch}
                    onChange={(e) => setCategorySearch(e.target.value)}
                    placeholder={t('catalog.categorySearchPlaceholder')}
                    className="w-full px-2.5 py-1.5 rounded bg-surface border border-outline-variant text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
                <div className="flex flex-col gap-1.5 max-h-56 overflow-y-auto pe-1">
                  {filteredCategories.length === 0 ? (
                    <p className="text-label-sm text-on-surface-variant px-1 py-1">
                      {t('catalog.noCategoriesFound')}
                    </p>
                  ) : (
                    filteredCategories.map((cat) => {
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
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );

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
                : totalElements === 1
                  ? t('catalog.showingCountOne', {
                      shown: books.length,
                      total: totalElements,
                    })
                  : t('catalog.showingCountOther', {
                      shown: books.length,
                      total: totalElements,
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

          {!loading && error === null && books.length === 0 && (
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

          {!loading && error === null && books.length > 0 && (
            <>
              <div className="bg-surface-container rounded-lg p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
                {books.map((book) => (
                  <BookCard key={book.id} book={book} />
                ))}
              </div>

              {loadMoreError !== null && (
                <ErrorBanner
                  title={t('catalog.errorTitle')}
                  message={loadMoreError || t('catalog.errorMessage')}
                  onRetry={handleLoadMore}
                />
              )}

              <LoadMoreBar
                shownCount={books.length}
                totalElements={totalElements}
                hasNext={hasNext}
                loadingMore={loadingMore}
                onLoadMore={handleLoadMore}
                t={t}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
