import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Sparkles,
  Tag,
} from 'lucide-react';

const PARENT_ORDER = [
  'fiction',
  'nonfiction',
  'kids-ya',
  'mangas-comics',
  'schooling-stationery',
];

const FALLBACK_GROUPS = [
  {
    id: 'fallback-fiction',
    slug: 'fiction',
    name: 'Fiction',
    children: [
      { id: 'fb-lit-fic', slug: 'literature-fiction', name: 'Literature & Fiction' },
      { id: 'fb-mystery', slug: 'mystery-thriller', name: 'Mystery & Thriller' },
      { id: 'fb-scifi', slug: 'science-fiction-fantasy', name: 'Sci-Fi & Fantasy' },
      { id: 'fb-romance', slug: 'romance', name: 'Romance' },
      { id: 'fb-classics', slug: 'classics', name: 'Classics' },
      { id: 'fb-poetry', slug: 'poetry-drama', name: 'Poetry & Drama' },
    ],
  },
  {
    id: 'fallback-nonfiction',
    slug: 'nonfiction',
    name: 'Non-Fiction',
    children: [
      { id: 'fb-selfhelp', slug: 'personal-development', name: 'Personal Development' },
      { id: 'fb-history', slug: 'history-politics', name: 'History & Politics' },
      { id: 'fb-biography', slug: 'biography-memoir', name: 'Biography & Memoir' },
      { id: 'fb-business', slug: 'business-economics', name: 'Business & Economics' },
      { id: 'fb-philosophy', slug: 'philosophy', name: 'Philosophy' },
      { id: 'fb-science', slug: 'science-nature', name: 'Science & Nature' },
    ],
  },
  {
    id: 'fallback-kids-ya',
    slug: 'kids-ya',
    name: 'Kids & YA',
    children: [
      { id: 'fb-youth', slug: 'youth-jeunesse', name: 'Youth & Jeunesse' },
      { id: 'fb-picture', slug: 'picture-books', name: 'Picture Books' },
      { id: 'fb-middle-grade', slug: 'middle-grade', name: 'Middle Grade' },
      { id: 'fb-ya-fic', slug: 'young-adult', name: 'Young Adult' },
    ],
  },
  {
    id: 'fallback-mangas-comics',
    slug: 'mangas-comics',
    name: 'Mangas & Comics',
    children: [
      { id: 'fb-manga', slug: 'mangas-comics', name: 'Mangas' },
      { id: 'fb-shonen', slug: 'shonen', name: 'Shonen' },
      { id: 'fb-seinen', slug: 'seinen', name: 'Seinen' },
      { id: 'fb-comics', slug: 'graphic-novels', name: 'Graphic Novels' },
    ],
  },
  {
    id: 'fallback-schooling-stationery',
    slug: 'schooling-stationery',
    name: 'Schooling & Stationery',
    children: [
      { id: 'fb-schooling', slug: 'schooling-pedagogy', name: 'Schooling & Pedagogy' },
      { id: 'fb-languages', slug: 'language-learning', name: 'Language Learning' },
      { id: 'fb-stationery', slug: 'stationery', name: 'Stationery' },
      { id: 'fb-exam-prep', slug: 'exam-prep', name: 'Exam Prep' },
    ],
  },
];

function sortByOrderAndName(a, b) {
  const orderA = Number.isFinite(a.displayOrder) ? a.displayOrder : 999;
  const orderB = Number.isFinite(b.displayOrder) ? b.displayOrder : 999;
  if (orderA !== orderB) return orderA - orderB;
  return String(a.name || '').localeCompare(String(b.name || ''));
}

function buildMenuGroups(categories) {
  const list = Array.isArray(categories) ? categories.filter(Boolean) : [];
  if (list.length === 0) return FALLBACK_GROUPS;

  const parents = list.filter(
    (cat) => cat.parentId === null || cat.parentId === undefined
  );
  if (parents.length === 0) return FALLBACK_GROUPS;

  const childrenByParentId = new Map();
  for (const cat of list) {
    if (cat.parentId !== null && cat.parentId !== undefined) {
      const key = String(cat.parentId);
      const bucket = childrenByParentId.get(key) || [];
      bucket.push(cat);
      childrenByParentId.set(key, bucket);
    }
  }

  const sortedParents = [...parents].sort((a, b) => {
    const idxA = PARENT_ORDER.indexOf(a.slug);
    const idxB = PARENT_ORDER.indexOf(b.slug);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return sortByOrderAndName(a, b);
  });

  return sortedParents.map((parent) => {
    const nested = Array.isArray(parent.children) ? parent.children : [];
    const fromFlat = childrenByParentId.get(String(parent.id)) || [];
    const mergedChildren = fromFlat.length > 0 ? fromFlat : nested;
    return {
      id: parent.id ?? parent.slug,
      slug: parent.slug,
      name: parent.name,
      children: [...mergedChildren].sort(sortByOrderAndName),
    };
  });
}

export default function UtilityBar({
  categories = [],
  activeKey = null,
  openKey = null,
  onOpenMenu,
  onToggleMenu,
  onCloseMenu,
  t,
}) {
  const navRef = useRef(null);
  const closeTimerRef = useRef(null);
  const groups = useMemo(() => buildMenuGroups(categories), [categories]);
  const openGroup = openKey
    ? groups.find((group) => group.slug === openKey) || null
    : null;

  const cancelClose = useCallback(() => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const scheduleClose = useCallback(() => {
    if (!openGroup) return;
    cancelClose();
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      onCloseMenu?.();
    }, 120);
  }, [cancelClose, onCloseMenu, openGroup]);

  useEffect(() => cancelClose, [cancelClose]);

  useEffect(() => {
    if (!openGroup) return undefined;

    function handlePointerDown(event) {
      if (navRef.current && !navRef.current.contains(event.target)) {
        cancelClose();
        onCloseMenu?.();
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        cancelClose();
        onCloseMenu?.();
      }
    }

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openGroup, onCloseMenu, cancelClose]);

  const panelId = openGroup ? `megamenu-panel-${openGroup.slug}` : undefined;

  return (
    <nav
      ref={navRef}
      aria-label={t('nav.ariaLabel')}
      onMouseEnter={cancelClose}
      onMouseLeave={scheduleClose}
      className="relative bg-[#1a1c1c] text-surface border-t border-white/10"
    >
      <div className="max-w-[1280px] mx-auto px-gutter-md lg:px-gutter-xl h-11 flex items-center justify-start gap-1 sm:gap-2 overflow-x-auto no-scrollbar">
        {groups.map((group) => {
          const isOpen = openGroup?.slug === group.slug;
          const isActive = activeKey === group.slug;
          const highlighted = isOpen || isActive;

          return (
            <button
              key={group.id}
              type="button"
              onClick={() => {
                cancelClose();
                onToggleMenu?.(group.slug);
              }}
              onMouseEnter={() => {
                cancelClose();
                if (openGroup && openGroup.slug !== group.slug) {
                  onOpenMenu?.(group.slug);
                }
              }}
              aria-expanded={isOpen}
              aria-haspopup="true"
              aria-controls={isOpen ? panelId : undefined}
              className={`relative h-8 px-3 rounded-sm text-label-md whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors duration-120 focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 ${
                highlighted
                  ? 'bg-primary text-on-primary'
                  : 'text-surface hover:bg-surface/10 hover:text-surface'
              }`}
            >
              <span>{group.name}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
                  isOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
              {isOpen && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-1 -bottom-1.5 h-0.5 rounded-full bg-primary"
                />
              )}
            </button>
          );
        })}
      </div>

      {openGroup && (
        <div
          id={panelId}
          role="region"
          aria-label={openGroup.name}
          onMouseEnter={cancelClose}
          className="megamenu-panel absolute inset-x-0 top-full z-50 bg-surface text-on-surface border-b border-outline-variant shadow-xl max-h-[75vh] overflow-y-auto"
        >
          <div className="max-w-[1280px] mx-auto grid grid-cols-1 lg:grid-cols-12">
            {/* Left soft column — 3 quick-link cards */}
            <div className="lg:col-span-3 bg-surface-container p-5 lg:p-6 border-b lg:border-b-0 lg:border-e border-outline-variant flex flex-col gap-2.5">
              <Link
                to={`/catalog?categorySlug=${encodeURIComponent(openGroup.slug)}&sort=newest`}
                onClick={() => onCloseMenu?.()}
                className="group bg-surface border border-outline-variant hover:border-primary hover:bg-primary-container/25 rounded-md px-3.5 py-2.5 flex items-center gap-2.5 text-label-md text-on-surface text-start transition-colors duration-120"
              >
                <Sparkles className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                <span className="min-w-0 truncate">
                  {t('nav.newInCategory', { category: openGroup.name })}
                </span>
                <ChevronRight
                  className="w-4 h-4 ms-auto text-outline group-hover:text-primary shrink-0 rtl-flip"
                  aria-hidden="true"
                />
              </Link>

              <Link
                to={`/catalog?categorySlug=${encodeURIComponent(openGroup.slug)}&inStockOnly=true`}
                onClick={() => onCloseMenu?.()}
                className="group bg-surface border border-outline-variant hover:border-primary hover:bg-primary-container/25 rounded-md px-3.5 py-2.5 flex items-center gap-2.5 text-label-md text-on-surface text-start transition-colors duration-120"
              >
                <CheckCircle2 className="w-4 h-4 text-secondary shrink-0" aria-hidden="true" />
                <span className="min-w-0 truncate">{t('nav.inStockNow')}</span>
                <ChevronRight
                  className="w-4 h-4 ms-auto text-outline group-hover:text-primary shrink-0 rtl-flip"
                  aria-hidden="true"
                />
              </Link>

              <Link
                to={`/catalog?categorySlug=${encodeURIComponent(openGroup.slug)}&sort=price_asc`}
                onClick={() => onCloseMenu?.()}
                className="group bg-surface border border-outline-variant hover:border-primary hover:bg-primary-container/25 rounded-md px-3.5 py-2.5 flex items-center gap-2.5 text-label-md text-on-surface text-start transition-colors duration-120"
              >
                <Tag
                  className="w-4 h-4 text-on-surface-variant group-hover:text-primary shrink-0"
                  aria-hidden="true"
                />
                <span className="min-w-0 truncate">{t('nav.lowPrices')}</span>
                <ChevronRight
                  className="w-4 h-4 ms-auto text-outline group-hover:text-primary shrink-0 rtl-flip"
                  aria-hidden="true"
                />
              </Link>
            </div>

            {/* Right clean subcategory grid + bold red See All link */}
            <div className="lg:col-span-9 bg-surface p-5 lg:p-6 flex flex-col justify-between gap-5">
              {openGroup.children.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-2.5">
                  {openGroup.children.map((child) => (
                    <Link
                      key={child.id ?? child.slug}
                      to={`/catalog?categorySlug=${encodeURIComponent(child.slug)}`}
                      onClick={() => onCloseMenu?.()}
                      className="text-body-md text-on-surface-variant hover:text-primary hover:underline underline-offset-4 py-1 text-start transition-colors duration-120 truncate"
                    >
                      {child.name}
                    </Link>
                  ))}
                </div>
              )}

              <div className="pt-4 border-t border-outline-variant flex items-center justify-start">
                <Link
                  to={`/catalog?categorySlug=${encodeURIComponent(openGroup.slug)}`}
                  onClick={() => onCloseMenu?.()}
                  className="inline-flex items-center gap-1.5 text-label-lg font-semibold text-primary hover:text-primary-hover hover:underline underline-offset-4 transition-colors duration-120"
                >
                  <span>{t('nav.seeAllCategory', { category: openGroup.name })}</span>
                  <ArrowRight className="w-4 h-4 shrink-0 rtl-flip" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}
