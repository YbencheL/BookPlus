import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Gift,
  Package,
  RefreshCw,
  Truck,
  XCircle,
} from 'lucide-react';
import BookCover from './BookCover.jsx';
import { formatMad } from '../lib/format.js';

const ORDER_STEPS = [
  { key: 'PENDING', icon: Clock },
  { key: 'CONFIRMED', icon: ClipboardCheck },
  { key: 'PACKING', icon: Package },
  { key: 'SHIPPED', icon: Truck, flip: true },
  { key: 'DELIVERED', icon: CheckCircle2 },
];

function getStatusBadgeClass(status) {
  switch (status) {
    case 'DELIVERED':
      return 'bg-secondary text-on-secondary';
    case 'CONFIRMED':
    case 'SHIPPED':
      return 'bg-secondary-container text-on-secondary-container';
    case 'PACKING':
      return 'bg-[#FEF3C7] text-warning';
    case 'CANCELLED':
      return 'bg-primary-container text-on-primary-container';
    case 'PENDING':
    default:
      return 'bg-surface text-on-surface border border-outline-variant';
  }
}

function formatOrderDate(iso) {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '—';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(parsed);
}

function TrackingSkeleton({ t }) {
  return (
    <div
      className="flex flex-col gap-gutter-lg animate-pulse"
      aria-busy="true"
      aria-label={t('common.loading')}
    >
      <div className="bg-surface-container rounded-lg p-6 h-24" />
      <div className="bg-surface border border-outline-variant rounded-lg p-6 h-32" />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
        <div className="lg:col-span-8 bg-surface-container rounded-lg p-6 h-56" />
        <div className="lg:col-span-4 bg-surface-container rounded-lg p-6 h-56" />
      </div>
    </div>
  );
}

export default function OrderTrackingView({
  order = null,
  loading = false,
  error = null,
  justPlaced = false,
  onRetry,
  t,
}) {
  if (loading) {
    return <TrackingSkeleton t={t} />;
  }

  if (error || !order) {
    return (
      <div className="bg-surface-container rounded-lg p-8 sm:p-12 flex flex-col items-center text-center gap-4">
        <span className="w-14 h-14 rounded-full bg-primary-container flex items-center justify-center text-error">
          <AlertCircle className="w-6 h-6" aria-hidden="true" />
        </span>
        <h1 className="font-display text-headline-md text-on-surface">
          {t('orders.notFoundTitle')}
        </h1>
        <p className="text-body-md text-on-surface-variant max-w-md">
          {error || t('common.somethingWentWrong')}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-label-md transition-colors duration-120"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>{t('common.retry')}</span>
            </button>
          )}
          <Link
            to="/account?tab=orders"
            className="px-5 py-2.5 rounded bg-surface border border-outline-variant hover:bg-surface-variant text-on-surface text-label-md transition-colors duration-120"
          >
            {t('orders.backToOrders')}
          </Link>
        </div>
      </div>
    );
  }

  const isCancelled = order.status === 'CANCELLED';
  const activeIndex = ORDER_STEPS.findIndex((step) => step.key === order.status);
  const items = Array.isArray(order.items) ? order.items : [];
  const paymentLabel =
    order.paymentMethod === 'CMI' ? t('orders.paymentCMI') : t('orders.paymentCOD');

  return (
    <div className="flex flex-col gap-gutter-lg">
      {justPlaced && (
        <div
          role="status"
          className="bg-secondary-container border border-secondary/25 rounded-lg p-4 sm:p-5 flex items-start gap-3 text-on-secondary-container"
        >
          <CheckCircle2 className="w-5 h-5 text-secondary shrink-0 mt-0.5" aria-hidden="true" />
          <div className="flex flex-col gap-0.5 text-start">
            <p className="text-title-md">{t('orders.placedTitle')}</p>
            <p className="text-body-md opacity-90">{t('orders.placedDescription')}</p>
          </div>
        </div>
      )}

      <div>
        <Link
          to="/account?tab=orders"
          className="inline-flex items-center gap-1.5 text-label-md text-on-surface-variant hover:text-primary transition-colors duration-120"
        >
          <ArrowLeft className="w-4 h-4 rtl-flip" aria-hidden="true" />
          <span>{t('orders.backToOrders')}</span>
        </Link>
      </div>

      {/* Order Header */}
      <section className="bg-surface-container rounded-lg p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1 text-start">
          <span className="text-label-sm text-on-surface-variant">
            {t('orders.orderNumber')}
          </span>
          <h1 className="font-display text-headline-md sm:text-headline-lg text-on-surface tabular-nums">
            <span dir="ltr">{order.orderNumber}</span>
          </h1>
          <p className="text-body-md text-on-surface-variant tabular-nums">
            {t('orders.placedOn')}: {formatOrderDate(order.createdAt)}
          </p>
        </div>

        <span
          className={`px-3.5 py-1.5 rounded-full text-label-md font-semibold self-start sm:self-center whitespace-nowrap ${getStatusBadgeClass(
            order.status
          )}`}
        >
          {t(`orders.status.${order.status}`)}
        </span>
      </section>

      {/* Progress Timeline */}
      <section
        aria-labelledby="tracking-timeline-heading"
        className="bg-surface border border-outline-variant rounded-lg p-5 sm:p-6 flex flex-col gap-gutter-md"
      >
        <h2 id="tracking-timeline-heading" className="text-title-lg text-on-surface text-start">
          {t('orders.trackingHeading')}
        </h2>

        {isCancelled ? (
          <div className="bg-primary-container border border-error/25 text-on-primary-container rounded-md p-4 flex items-start gap-3">
            <XCircle className="w-5 h-5 text-error shrink-0 mt-0.5" aria-hidden="true" />
            <div className="flex flex-col gap-0.5 text-start">
              <p className="text-title-md">{t('orders.status.CANCELLED')}</p>
              <p className="text-body-md opacity-90">{t('orders.cancelledDescription')}</p>
            </div>
          </div>
        ) : (
          <ol
            aria-label={t('orders.trackingHeading')}
            className="grid grid-cols-1 sm:grid-cols-5 gap-4 sm:gap-2"
          >
            {ORDER_STEPS.map((step, index) => {
              const Icon = step.icon;
              const isCompleted = activeIndex > index;
              const isCurrent = activeIndex === index;

              return (
                <li
                  key={step.key}
                  aria-current={isCurrent ? 'step' : undefined}
                  className="relative flex sm:flex-col items-center sm:text-center gap-3 sm:gap-2.5"
                >
                  {index < ORDER_STEPS.length - 1 && (
                    <span
                      aria-hidden="true"
                      className={`hidden sm:block absolute top-5 start-1/2 w-[calc(100%+0.5rem)] h-0.5 ${
                        isCompleted ? 'bg-secondary' : 'bg-outline-variant'
                      }`}
                    />
                  )}
                  <span
                    className={`relative z-10 w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-colors duration-120 ${
                      isCompleted
                        ? 'bg-secondary text-on-secondary'
                        : isCurrent
                          ? 'bg-primary text-on-primary ring-4 ring-primary-container'
                          : 'bg-surface-container text-on-surface-variant border border-outline-variant'
                    }`}
                  >
                    {isCompleted ? (
                      <Check className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Icon
                        className={`w-4 h-4 ${step.flip ? 'rtl-flip' : ''}`}
                        aria-hidden="true"
                      />
                    )}
                  </span>
                  <span
                    className={`text-label-md ${
                      isCurrent
                        ? 'text-primary font-semibold'
                        : isCompleted
                          ? 'text-secondary font-semibold'
                          : 'text-on-surface-variant'
                    }`}
                  >
                    {t(`orders.status.${step.key}`)}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {/* Items Snapshot + Metadata & Totals */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        <section
          aria-labelledby="order-items-heading"
          className="lg:col-span-8 bg-surface-container rounded-lg p-5 sm:p-6 flex flex-col gap-3"
        >
          <h2 id="order-items-heading" className="text-title-lg text-on-surface text-start">
            {t('orders.itemsHeading')}
          </h2>

          <ul className="flex flex-col gap-3">
            {items.map((item) => {
              const bookHref = item?.bookId ? `/books/${item.bookId}` : null;
              return (
                <li
                  key={item.id ?? `${item.bookId}-${item.isbn13}`}
                  className="bg-surface rounded-md p-4 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-12 h-16 rounded-sm overflow-hidden bg-surface-container shrink-0">
                      <BookCover
                        src={item.coverImageUrl}
                        title={item.title}
                        placeholderCompact
                      />
                    </div>
                    <div className="flex flex-col gap-0.5 min-w-0 text-start">
                      {bookHref ? (
                        <Link
                          to={bookHref}
                          className="text-title-md text-on-surface hover:text-primary line-clamp-2 transition-colors duration-120"
                        >
                          {item.title}
                        </Link>
                      ) : (
                        <p className="text-title-md text-on-surface line-clamp-2">{item.title}</p>
                      )}
                      {item.isbn13 && (
                        <p className="text-label-sm text-on-surface-variant tabular-nums" dir="ltr">
                          {t('common.isbn')}: {item.isbn13}
                        </p>
                      )}
                      <p className="text-label-sm text-on-surface-variant tabular-nums" dir="ltr">
                        {item.quantity} × {formatMad(item.unitPriceMad)}
                      </p>
                    </div>
                  </div>
                  <span
                    className="text-title-md text-on-surface tabular-nums whitespace-nowrap shrink-0"
                    dir="ltr"
                  >
                    {formatMad(item.lineTotalMad)}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>

        <aside className="lg:col-span-4 flex flex-col gap-gutter-md">
          <div className="bg-surface-container rounded-lg p-5 flex flex-col gap-3 text-start">
            <h2 className="text-title-lg text-on-surface">{t('orders.detailsHeading')}</h2>
            <dl className="flex flex-col gap-2.5 text-body-md">
              <div className="flex flex-col gap-0.5">
                <dt className="text-label-sm text-on-surface-variant">
                  {t('orders.paymentMethod')}
                </dt>
                <dd className="text-on-surface font-medium">{paymentLabel}</dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-label-sm text-on-surface-variant">
                  {t('orders.shippingCity')}
                </dt>
                <dd className="text-on-surface font-medium">{order.shippingCity || '—'}</dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-label-sm text-on-surface-variant">
                  {t('orders.shippingAddress')}
                </dt>
                <dd className="text-on-surface break-words">{order.shippingAddress || '—'}</dd>
              </div>
              {order.giftWrap && (
                <div className="flex flex-col gap-1.5 pt-2 border-t border-outline-variant">
                  <dt className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary-container text-on-primary-container text-label-sm font-semibold self-start">
                    <Gift className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{t('checkout.giftWrapLabel')}</span>
                  </dt>
                  {order.giftNote && (
                    <dd className="border-s-2 border-primary bg-surface rounded-e-md px-3 py-2 text-body-md text-on-surface italic break-words">
                      <span className="block text-label-sm not-italic text-on-surface-variant mb-0.5">
                        {t('checkout.giftNoteLabel')}
                      </span>
                      “{order.giftNote}”
                    </dd>
                  )}
                </div>
              )}
            </dl>
          </div>

          <div className="bg-surface-container rounded-lg p-5 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-body-md text-on-surface-variant">{t('orders.subtotal')}</span>
              <span className="text-label-lg text-on-surface tabular-nums" dir="ltr">
                {formatMad(order.subtotalMad)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-body-md text-on-surface-variant">{t('orders.shipping')}</span>
              <span className="text-label-lg text-on-surface tabular-nums" dir="ltr">
                {formatMad(order.shippingCostMad)}
              </span>
            </div>
            {order.giftWrap && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-body-md text-on-surface-variant inline-flex items-center gap-1.5">
                  <Gift className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                  <span>{t('checkout.giftWrapLabel')}</span>
                </span>
                <span className="text-label-lg text-on-surface tabular-nums" dir="ltr">
                  {formatMad(order.giftWrapFeeMad ?? 15)}
                </span>
              </div>
            )}
            <div className="h-px bg-outline-variant my-1" />
            <div className="flex items-center justify-between gap-2">
              <span className="text-title-md text-on-surface">{t('orders.total')}</span>
              <span className="font-display text-headline-md text-primary tabular-nums" dir="ltr">
                {formatMad(order.totalMad)}
              </span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
