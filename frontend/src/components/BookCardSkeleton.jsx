export default function BookCardSkeleton({ count = 4, gridClassName }) {
  const defaultGrid =
    'bg-surface-container rounded-lg p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md';

  return (
    <div
      className={gridClassName || defaultGrid}
      aria-busy="true"
      aria-label="Loading books"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-surface rounded-md p-4 flex flex-col justify-between gap-3 animate-pulse"
        >
          <div className="flex flex-col gap-3">
            <div className="aspect-[3/4] rounded bg-surface-variant" />
            <div className="h-4 w-4/5 rounded bg-surface-variant" />
            <div className="h-3.5 w-3/5 rounded bg-surface-container" />
          </div>
          <div className="flex flex-col gap-2 pt-2">
            <div className="flex items-center justify-between gap-2">
              <div className="h-4 w-20 rounded bg-surface-variant" />
              <div className="h-3.5 w-14 rounded bg-surface-container" />
            </div>
            <div className="h-3 w-32 rounded bg-surface-container" />
            <div className="h-8 w-full rounded bg-surface-container" />
          </div>
        </div>
      ))}
    </div>
  );
}
