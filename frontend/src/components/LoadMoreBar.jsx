import { Loader2 } from 'lucide-react';
import BookCardSkeleton from './BookCardSkeleton.jsx';

export default function LoadMoreBar({
  shownCount = 0,
  totalElements = 0,
  hasNext = false,
  loadingMore = false,
  onLoadMore,
  t,
}) {
  if (!loadingMore && !hasNext && totalElements <= 0) {
    return null;
  }

  const progressPercent =
    totalElements > 0
      ? Math.min(100, Math.round((shownCount / totalElements) * 100))
      : 0;

  return (
    <div className="flex flex-col gap-gutter-md pt-2">
      {loadingMore && <BookCardSkeleton count={4} />}

      <div className="flex flex-col items-center gap-3 pt-2">
        {totalElements > 0 && (
          <div className="flex flex-col items-center gap-2 w-full max-w-xs">
            <p className="text-body-md text-on-surface-variant tabular-nums text-center">
              {t('catalog.showingOfTotal', { shown: shownCount, total: totalElements })}
            </p>
            <div
              className="w-full h-1 rounded-full bg-surface-variant overflow-hidden"
              aria-hidden="true"
            >
              <div
                className="h-full rounded-full bg-primary transition-all duration-220"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}

        {hasNext ? (
          <button
            type="button"
            onClick={onLoadMore}
            disabled={loadingMore}
            aria-busy={loadingMore}
            className="min-w-[200px] px-6 py-2.5 rounded bg-surface border border-on-surface text-on-surface hover:bg-on-surface hover:text-surface disabled:opacity-60 disabled:cursor-not-allowed text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-120"
          >
            {loadingMore && (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
            )}
            <span>{loadingMore ? t('catalog.loadingMore') : t('catalog.loadMore')}</span>
          </button>
        ) : (
          totalElements > 0 && (
            <div className="w-full flex items-center gap-3 pt-1" role="status">
              <div className="flex-1 h-px bg-outline-variant" />
              <span className="px-3.5 py-1 rounded-full bg-surface-container border border-outline-variant text-label-sm font-medium text-on-surface-variant whitespace-nowrap">
                {t('catalog.endOfCatalog')}
              </span>
              <div className="flex-1 h-px bg-outline-variant" />
            </div>
          )
        )}
      </div>
    </div>
  );
}
