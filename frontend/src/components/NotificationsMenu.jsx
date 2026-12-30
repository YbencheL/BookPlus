import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';

export default function NotificationsMenu({
  unreadCount = 0,
  items = [],
  loading = false,
  onMarkRead,
  onMarkAllRead,
  t,
}) {
  const list = Array.isArray(items) ? items : [];
  const count = Number(unreadCount) || 0;

  return (
    <div className="border-t border-outline-variant pt-3 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 min-w-0">
          <Bell className="w-3.5 h-3.5 text-on-surface-variant shrink-0" aria-hidden="true" />
          <span className="text-label-sm font-semibold text-on-surface truncate">
            {t('notifications.heading')}
          </span>
          {count > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-primary text-on-primary text-[11px] font-bold leading-none tabular-nums shrink-0">
              {count}
            </span>
          )}
        </div>

        {count > 0 && onMarkAllRead && (
          <button
            type="button"
            onClick={() => onMarkAllRead()}
            className="text-[11px] font-semibold text-primary hover:underline whitespace-nowrap shrink-0"
          >
            {t('notifications.markAllRead')}
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex flex-col gap-1.5" aria-busy="true">
          <div className="h-10 rounded bg-surface-container animate-pulse" />
          <div className="h-10 rounded bg-surface-container animate-pulse" />
        </div>
      ) : list.length === 0 ? (
        <p className="py-2.5 px-2 rounded bg-surface-container/60 text-center text-label-sm text-on-surface-variant">
          {t('notifications.empty')}
        </p>
      ) : (
        <ul className="max-h-48 overflow-y-auto flex flex-col gap-1 pe-0.5">
          {list.map((item) => {
            const isUnread = item.read === false || item.isRead === false;
            const itemClasses = `w-full px-2.5 py-2 rounded-md border flex items-start gap-2 text-start transition-colors duration-120 ${
              isUnread
                ? 'bg-primary-container/70 border-primary/15 hover:bg-primary-container'
                : 'bg-surface border-transparent hover:bg-surface-container'
            }`;

            const content = (
              <>
                <span
                  className={`w-2 h-2 rounded-full shrink-0 mt-1.5 ${
                    isUnread ? 'bg-primary' : 'bg-transparent'
                  }`}
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1 flex flex-col gap-0.5">
                  {item.title && (
                    <span className="text-label-sm font-semibold text-on-surface line-clamp-1">
                      {item.title}
                    </span>
                  )}
                  {(item.message || item.body) && (
                    <span className="text-[12px] text-on-surface-variant line-clamp-2 leading-snug">
                      {item.message || item.body}
                    </span>
                  )}
                </span>
              </>
            );

            return (
              <li key={item.id ?? `${item.title}-${item.createdAt}`}>
                {item.linkUrl ? (
                  <Link
                    to={item.linkUrl}
                    onClick={() => onMarkRead?.(item)}
                    className={itemClasses}
                  >
                    {content}
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => onMarkRead?.(item)}
                    className={itemClasses}
                  >
                    {content}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
