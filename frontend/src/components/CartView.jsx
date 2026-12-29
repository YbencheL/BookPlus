import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Banknote,
  CreditCard,
  Loader2,
  MapPin,
  Minus,
  Plus,
  ShoppingCart,
  Trash2,
  Truck,
} from 'lucide-react';
import BookCover from './BookCover.jsx';
import { formatMad } from '../lib/format.js';

function getCityOption(entry) {
  if (typeof entry === 'string') {
    return { name: entry, feeMad: null, estimatedDelivery: null };
  }
  return {
    name: entry?.city ?? '',
    feeMad: entry?.feeMad ?? null,
    estimatedDelivery: entry?.estimatedDelivery ?? null,
  };
}

function CartSkeleton({ t }) {
  return (
    <div
      className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start animate-pulse"
      aria-busy="true"
      aria-label={t('common.loading')}
    >
      <div className="lg:col-span-8 flex flex-col gap-gutter-lg">
        <div className="bg-surface-container rounded-lg p-6 flex flex-col gap-4">
          <div className="h-6 w-48 rounded bg-surface-variant" />
          {[0, 1].map((idx) => (
            <div key={idx} className="bg-surface rounded-md p-4 flex items-center gap-4">
              <div className="w-16 h-24 rounded-sm bg-surface-variant shrink-0" />
              <div className="flex-1 flex flex-col gap-2">
                <div className="h-4 w-2/3 rounded bg-surface-variant" />
                <div className="h-3 w-1/3 rounded bg-surface-variant" />
                <div className="h-3 w-24 rounded bg-surface-variant" />
              </div>
              <div className="h-8 w-24 rounded bg-surface-variant hidden sm:block" />
            </div>
          ))}
        </div>
        <div className="bg-surface-container rounded-lg p-6 flex flex-col gap-4">
          <div className="h-6 w-40 rounded bg-surface-variant" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="h-11 rounded bg-surface-variant" />
            <div className="h-11 rounded bg-surface-variant" />
            <div className="h-24 rounded bg-surface-variant sm:col-span-2" />
          </div>
        </div>
      </div>
      <div className="lg:col-span-4 bg-surface-container rounded-lg p-6 flex flex-col gap-4">
        <div className="h-6 w-36 rounded bg-surface-variant" />
        <div className="h-4 w-full rounded bg-surface-variant" />
        <div className="h-4 w-full rounded bg-surface-variant" />
        <div className="h-px bg-outline-variant" />
        <div className="h-7 w-full rounded bg-surface-variant" />
        <div className="h-12 w-full rounded bg-surface-variant" />
      </div>
    </div>
  );
}

export default function CartView({
  isAuthenticated = false,
  loading = false,
  cart = null,
  updatingItemId = null,
  onUpdateQty,
  onRemoveItem,
  cities = [],
  addresses = [],
  selectedAddressId = null,
  onSelectAddress,
  shippingCity = '',
  onCityChange,
  shippingAddress = '',
  onAddressChange,
  paymentMethod = 'COD',
  onPaymentChange,
  shippingFee = null,
  estimatedDelivery = null,
  onSubmitOrder,
  submitting = false,
  error = null,
  fieldErrors = null,
  t,
}) {
  const errors = fieldErrors || {};
  const items = Array.isArray(cart?.items) ? cart.items : [];
  const totalItems = Number.isFinite(cart?.totalItems)
    ? cart.totalItems
    : items.reduce((sum, item) => sum + (Number(item?.quantity) || 0), 0);
  const subtotalMad = Number(cart?.subtotalMad ?? 0);
  const numericShipping = shippingFee !== null && shippingFee !== undefined ? Number(shippingFee) : null;
  const totalMad = Number.isFinite(numericShipping) ? subtotalMad + numericShipping : subtotalMad;

  if (!isAuthenticated) {
    return (
      <div className="bg-surface-container rounded-lg p-8 sm:p-12 flex flex-col items-center text-center gap-4">
        <span className="w-14 h-14 rounded-full bg-surface flex items-center justify-center text-on-surface-variant border border-outline-variant">
          <ShoppingCart className="w-6 h-6" aria-hidden="true" />
        </span>
        <h1 className="font-display text-headline-md text-on-surface">
          {t('cart.signInTitle')}
        </h1>
        <p className="text-body-md text-on-surface-variant max-w-md">
          {t('cart.signInDescription')}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            to="/auth"
            className="px-6 py-2.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-label-lg transition-colors duration-120"
          >
            {t('header.signIn')}
          </Link>
          <Link
            to="/catalog"
            className="px-5 py-2.5 rounded bg-surface border border-outline-variant hover:bg-surface-variant text-on-surface text-label-md transition-colors duration-120"
          >
            {t('common.browseCatalog')}
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex flex-col gap-gutter-lg">
        <div className="h-8 w-64 rounded bg-surface-container animate-pulse" />
        <CartSkeleton t={t} />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="bg-surface-container rounded-lg p-8 sm:p-12 flex flex-col items-center text-center gap-4">
        <span className="w-14 h-14 rounded-full bg-surface flex items-center justify-center text-on-surface-variant border border-outline-variant">
          <ShoppingCart className="w-6 h-6" aria-hidden="true" />
        </span>
        <h1 className="font-display text-headline-md text-on-surface">
          {t('cart.emptyTitle')}
        </h1>
        <p className="text-body-md text-on-surface-variant max-w-md">
          {t('cart.emptyDescription')}
        </p>
        <Link
          to="/catalog"
          className="px-6 py-2.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-label-lg transition-colors duration-120 mt-1"
        >
          {t('common.browseCatalog')}
        </Link>
      </div>
    );
  }

  function inputClass(name, extra = '') {
    const hasErr = Boolean(errors[name]);
    return `w-full px-3.5 py-2.5 rounded bg-surface border text-body-md text-on-surface placeholder:text-on-surface-variant/70 text-start transition-colors duration-120 focus:outline-none focus:ring-1 ${
      hasErr
        ? 'border-error focus:border-error focus:ring-error'
        : 'border-outline-variant focus:border-primary focus:ring-primary'
    } ${extra}`;
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-headline-lg text-on-surface text-start">
          {t('cart.title')}
        </h1>
        <p className="text-body-md text-on-surface-variant text-start">
          {t('cart.subtitle')}
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="bg-primary-container border border-error/25 rounded-lg p-4 flex items-start gap-2.5 text-on-primary-container"
        >
          <AlertCircle className="w-5 h-5 text-error shrink-0 mt-0.5" aria-hidden="true" />
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="text-label-md font-semibold">
              {t('common.somethingWentWrong')}
            </span>
            <span className="text-body-md break-words">{error}</span>
          </div>
        </div>
      )}

      <form
        onSubmit={onSubmitOrder}
        noValidate
        className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start"
      >
        {/* Left Column: Basket Items + Shipping + Payment */}
        <div className="lg:col-span-8 flex flex-col gap-gutter-lg">
          {/* Basket Items */}
          <section
            aria-labelledby="basket-items-heading"
            className="bg-surface-container rounded-lg p-5 sm:p-6 flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="basket-items-heading" className="text-title-lg text-on-surface text-start">
                {t('cart.itemsHeading')}
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-surface text-on-surface-variant text-label-sm font-semibold tabular-nums">
                {totalItems}
              </span>
            </div>

            <ul className="flex flex-col gap-3">
              {items.map((item) => {
                const qty = Number(item?.quantity) || 1;
                const isUpdating = updatingItemId !== null && String(updatingItemId) === String(item.id);
                const maxStock =
                  item?.availableStock !== null && item?.availableStock !== undefined
                    ? Number(item.availableStock)
                    : null;
                const bookHref = item?.bookId ? `/books/${item.bookId}` : '/catalog';

                return (
                  <li
                    key={item.id}
                    className="bg-surface rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-start sm:items-center gap-4 min-w-0">
                      <Link
                        to={bookHref}
                        className="w-16 h-24 rounded-sm overflow-hidden bg-surface-container shrink-0 block"
                      >
                        <BookCover
                          src={item.coverImageUrl}
                          title={item.title}
                          placeholderCompact
                        />
                      </Link>
                      <div className="flex flex-col gap-1 min-w-0">
                        <Link
                          to={bookHref}
                          className="text-title-md text-on-surface hover:text-primary line-clamp-2 text-start transition-colors duration-120"
                        >
                          {item.title}
                        </Link>
                        {item.isbn13 && (
                          <p
                            className="text-label-sm text-on-surface-variant tabular-nums text-start"
                            dir="ltr"
                          >
                            {t('common.isbn')}: {item.isbn13}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-3 pt-0.5">
                          <span
                            className="text-label-md text-on-surface-variant tabular-nums"
                            dir="ltr"
                          >
                            {formatMad(item.unitPriceMad)}
                          </span>
                          {item.inStock !== false ? (
                            <span className="inline-flex items-center gap-1.5 text-label-sm text-secondary">
                              <span className="w-2 h-2 rounded-full bg-secondary shrink-0" aria-hidden="true" />
                              <span>{t('common.inStock')}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-label-sm text-error">
                              <span className="w-2 h-2 rounded-full bg-error shrink-0" aria-hidden="true" />
                              <span>{t('common.outOfStock')}</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 sm:gap-4 self-end sm:self-center shrink-0">
                      <div className="inline-flex items-center border border-outline-variant rounded bg-surface">
                        <button
                          type="button"
                          onClick={() => onUpdateQty?.(item.id, qty - 1)}
                          disabled={isUpdating || qty <= 1}
                          aria-label={t('cart.decreaseQty')}
                          className="p-2 text-on-surface hover:bg-surface-container disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-120 rounded-s"
                        >
                          <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <span className="px-3 py-1 text-label-md text-on-surface tabular-nums min-w-8 text-center">
                          {isUpdating ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin inline" aria-hidden="true" />
                          ) : (
                            qty
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty?.(item.id, qty + 1)}
                          disabled={isUpdating || (maxStock !== null && qty >= maxStock)}
                          aria-label={t('cart.increaseQty')}
                          className="p-2 text-on-surface hover:bg-surface-container disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-120 rounded-e"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <span
                        className="text-title-md text-on-surface tabular-nums min-w-24 text-end whitespace-nowrap"
                        dir="ltr"
                      >
                        {formatMad(item.lineTotalMad ?? Number(item.unitPriceMad) * qty)}
                      </span>

                      <button
                        type="button"
                        onClick={() => onRemoveItem?.(item.id)}
                        disabled={isUpdating}
                        aria-label={t('cart.removeItem')}
                        className="p-2 rounded text-on-surface-variant hover:text-error hover:bg-primary-container disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-120"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Shipping Details */}
          <section
            aria-labelledby="shipping-heading"
            className="bg-surface-container rounded-lg p-5 sm:p-6 flex flex-col gap-gutter-md"
          >
            <h2 id="shipping-heading" className="text-title-lg text-on-surface text-start">
              {t('checkout.shippingHeading')}
            </h2>

            {Array.isArray(addresses) && addresses.length > 0 && (
              <div className="flex flex-col gap-2">
                <p className="text-label-md text-on-surface-variant text-start">
                  {t('checkout.savedAddresses')}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {addresses.map((addr) => {
                    const isSelected =
                      selectedAddressId !== null &&
                      String(selectedAddressId) === String(addr.id);
                    return (
                      <button
                        key={addr.id}
                        type="button"
                        onClick={() => onSelectAddress?.(addr.id)}
                        className={`p-3.5 rounded-md border text-start transition-colors duration-120 flex items-start gap-2.5 ${
                          isSelected
                            ? 'border-primary bg-primary-container text-on-primary-container'
                            : 'border-outline-variant bg-surface hover:border-outline text-on-surface'
                        }`}
                      >
                        <MapPin
                          className={`w-4 h-4 shrink-0 mt-0.5 ${
                            isSelected ? 'text-primary' : 'text-on-surface-variant'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="min-w-0 flex flex-col gap-0.5">
                          <span className="text-label-md font-semibold truncate">
                            {addr.label || addr.city}
                          </span>
                          <span className="text-label-sm text-on-surface-variant line-clamp-2">
                            {addr.addressLine}, {addr.city}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md items-start">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="checkout-city" className="text-label-md text-on-surface text-start">
                  {t('checkout.city')}
                </label>
                <select
                  id="checkout-city"
                  value={shippingCity}
                  onChange={(event) => onCityChange?.(event.target.value)}
                  aria-invalid={Boolean(errors.shippingCity)}
                  aria-describedby={errors.shippingCity ? 'checkout-city-error' : undefined}
                  className={inputClass('shippingCity')}
                >
                  <option value="">{t('checkout.selectCity')}</option>
                  {cities.map((entry) => {
                    const opt = getCityOption(entry);
                    return (
                      <option key={opt.name} value={opt.name}>
                        {opt.feeMad !== null
                          ? `${opt.name} — ${formatMad(opt.feeMad)}`
                          : opt.name}
                      </option>
                    );
                  })}
                </select>
                {errors.shippingCity && (
                  <p id="checkout-city-error" role="alert" className="text-label-sm text-error text-start">
                    {errors.shippingCity}
                  </p>
                )}
              </div>

              {estimatedDelivery && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-label-md text-on-surface text-start">
                    {t('checkout.estimatedDelivery')}
                  </span>
                  <div className="px-3.5 py-2.5 rounded bg-surface border border-outline-variant text-body-md text-on-surface inline-flex items-center gap-2">
                    <Truck className="w-4 h-4 text-secondary shrink-0 rtl-flip" aria-hidden="true" />
                    <span className="tabular-nums">{estimatedDelivery}</span>
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <label htmlFor="checkout-address" className="text-label-md text-on-surface text-start">
                  {t('checkout.addressLabel')}
                </label>
                <textarea
                  id="checkout-address"
                  rows={3}
                  value={shippingAddress}
                  onChange={(event) => onAddressChange?.(event.target.value)}
                  placeholder={t('checkout.addressPlaceholder')}
                  aria-invalid={Boolean(errors.shippingAddress)}
                  aria-describedby={errors.shippingAddress ? 'checkout-address-error' : undefined}
                  className={inputClass('shippingAddress')}
                />
                {errors.shippingAddress && (
                  <p id="checkout-address-error" role="alert" className="text-label-sm text-error text-start">
                    {errors.shippingAddress}
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Payment Method */}
          <section
            aria-labelledby="payment-heading"
            className="bg-surface-container rounded-lg p-5 sm:p-6 flex flex-col gap-gutter-md"
          >
            <h2 id="payment-heading" className="text-title-lg text-on-surface text-start">
              {t('checkout.paymentHeading')}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <label
                className={`rounded-md p-4 flex items-start gap-3 cursor-pointer transition-colors duration-120 ${
                  paymentMethod === 'COD'
                    ? 'border-2 border-primary bg-primary-container'
                    : 'border border-outline-variant bg-surface hover:border-outline'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value="COD"
                  checked={paymentMethod === 'COD'}
                  onChange={() => onPaymentChange?.('COD')}
                  className="mt-1 accent-primary shrink-0"
                />
                <span className="flex flex-col gap-1 min-w-0 text-start">
                  <span className="inline-flex items-center gap-2 text-title-md text-on-surface">
                    <Banknote className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                    <span>{t('checkout.codTitle')}</span>
                  </span>
                  <span className="text-body-md text-on-surface-variant">
                    {t('checkout.codDescription')}
                  </span>
                </span>
              </label>

              <label
                className={`rounded-md p-4 flex items-start gap-3 cursor-pointer transition-colors duration-120 ${
                  paymentMethod === 'CMI'
                    ? 'border-2 border-primary bg-primary-container'
                    : 'border border-outline-variant bg-surface hover:border-outline'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value="CMI"
                  checked={paymentMethod === 'CMI'}
                  onChange={() => onPaymentChange?.('CMI')}
                  className="mt-1 accent-primary shrink-0"
                />
                <span className="flex flex-col gap-1 min-w-0 text-start">
                  <span className="inline-flex items-center gap-2 text-title-md text-on-surface">
                    <CreditCard className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                    <span>{t('checkout.cmiTitle')}</span>
                  </span>
                  <span className="text-body-md text-on-surface-variant">
                    {t('checkout.cmiDescription')}
                  </span>
                </span>
              </label>
            </div>
          </section>
        </div>

        {/* Right Column: Sticky Order Summary */}
        <aside className="lg:col-span-4 bg-surface-container rounded-lg p-6 flex flex-col gap-gutter-md lg:sticky lg:top-28">
          <h2 className="text-title-lg text-on-surface text-start">
            {t('checkout.summaryHeading')}
          </h2>

          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-body-md text-on-surface-variant">
                {t('cart.subtotal')}
              </span>
              <span className="text-label-lg text-on-surface tabular-nums" dir="ltr">
                {formatMad(subtotalMad)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-body-md text-on-surface-variant">
                {t('checkout.shippingFee')}
              </span>
              <span className="text-label-lg text-on-surface tabular-nums" dir="ltr">
                {numericShipping !== null && Number.isFinite(numericShipping)
                  ? formatMad(numericShipping)
                  : '—'}
              </span>
            </div>
            <div className="h-px bg-outline-variant my-1" />
            <div className="flex items-center justify-between gap-2">
              <span className="text-title-md text-on-surface">
                {t('checkout.total')}
              </span>
              <span className="font-display text-headline-md text-primary tabular-nums" dir="ltr">
                {formatMad(totalMad)}
              </span>
            </div>
          </div>

          <div className="bg-secondary-container text-on-secondary-container rounded-md p-3 flex items-center gap-2.5">
            <Truck className="w-4 h-4 shrink-0 rtl-flip" aria-hidden="true" />
            <span className="text-label-sm">
              {estimatedDelivery || t('common.codAvailable')}
            </span>
          </div>

          <button
            type="submit"
            disabled={submitting}
            aria-busy={submitting}
            className="w-full py-3.5 px-4 rounded bg-primary hover:bg-primary-hover disabled:opacity-65 disabled:cursor-not-allowed text-on-primary text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-120"
          >
            {submitting && (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
            )}
            <span>
              {submitting ? t('checkout.placingOrder') : t('checkout.confirmOrder')}
            </span>
          </button>

          <Link
            to="/catalog"
            className="text-center text-label-md text-on-surface-variant hover:text-primary transition-colors duration-120"
          >
            {t('common.browseCatalog')}
          </Link>
        </aside>
      </form>
    </div>
  );
}
