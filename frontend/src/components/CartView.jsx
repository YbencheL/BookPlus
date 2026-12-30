import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Banknote,
  CreditCard,
  Gift,
  Loader2,
  MapPin,
  Minus,
  Plus,
  ShoppingCart,
  Trash2,
  Truck,
  User,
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

function getRegionOption(entry) {
  if (typeof entry === 'string') {
    return { value: entry, label: entry };
  }
  const value = entry?.value ?? entry?.name ?? entry?.code ?? '';
  const label = entry?.label ?? entry?.name ?? value;
  return { value, label };
}

function formatAddressLocation(addr) {
  return [addr?.city, addr?.region, addr?.zipCode].filter(Boolean).join(', ');
}

function FieldError({ id, message }) {
  if (!message) return null;
  return (
    <p
      id={id}
      role="alert"
      className="text-label-sm font-medium text-error text-start inline-flex items-start gap-1.5"
    >
      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
      <span>{message}</span>
    </p>
  );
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
  regions = [],
  addresses = [],
  selectedAddressId = null,
  onSelectAddress,
  shippingCity = '',
  onCityChange,
  shippingRegion = '',
  onRegionChange,
  shippingZipCode = '',
  onZipCodeChange,
  shippingAddress = '',
  onAddressChange,
  addressLabel = '',
  onAddressLabelChange,
  recipientName = '',
  onRecipientNameChange,
  recipientPhone = '',
  onRecipientPhoneChange,
  saveAddress = false,
  onSaveAddressChange,
  makeDefaultAddress = false,
  onMakeDefaultChange,
  showNewAddressForm = true,
  onToggleNewAddressForm,
  guestName = '',
  onGuestNameChange,
  guestEmail = '',
  onGuestEmailChange,
  guestPhone = '',
  onGuestPhoneChange,
  giftWrap = false,
  onGiftWrapChange,
  giftNote = '',
  onGiftNoteChange,
  giftWrapFee = 15,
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
  const safeAddresses = Array.isArray(addresses) ? addresses : [];
  const safeRegions = Array.isArray(regions) ? regions : [];
  const hasSavedAddresses = safeAddresses.length > 0;
  const shouldShowForm = !hasSavedAddresses || showNewAddressForm;
  const items = Array.isArray(cart?.items) ? cart.items : [];
  const totalItems = Number.isFinite(cart?.totalItems)
    ? cart.totalItems
    : items.reduce((sum, item) => sum + (Number(item?.quantity) || 0), 0);
  const FREE_SHIPPING_THRESHOLD = 350;
  const subtotalMad = Number(cart?.subtotalMad ?? 0);
  const remaining = Math.max(0, FREE_SHIPPING_THRESHOLD - Number(subtotalMad || 0));
  const freeShippingUnlocked =
    remaining === 0 && Number(subtotalMad || 0) >= FREE_SHIPPING_THRESHOLD;
  const progressPct = freeShippingUnlocked
    ? 100
    : Math.min(99, Math.floor((Number(subtotalMad || 0) / FREE_SHIPPING_THRESHOLD) * 100));
  const numericShipping =
    shippingFee !== null && shippingFee !== undefined ? Number(shippingFee) : null;
  const effectiveShippingFee = freeShippingUnlocked
    ? 0
    : Number.isFinite(numericShipping)
      ? numericShipping
      : null;
  const numericGiftFee = Number.isFinite(Number(giftWrapFee)) ? Number(giftWrapFee) : 15;
  const appliedGiftFee = giftWrap ? numericGiftFee : 0;
  const totalMad =
    (effectiveShippingFee !== null ? subtotalMad + effectiveShippingFee : subtotalMad) +
    appliedGiftFee;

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
        <div className="flex flex-wrap items-center justify-center gap-3 mt-1">
          <Link
            to="/catalog"
            className="px-6 py-2.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-label-lg transition-colors duration-120"
          >
            {t('common.browseCatalog')}
          </Link>
          {!isAuthenticated && (
            <Link
              to="/auth"
              className="px-5 py-2.5 rounded bg-surface border border-outline-variant hover:bg-surface-variant text-on-surface text-label-md transition-colors duration-120"
            >
              {t('header.signIn')}
            </Link>
          )}
        </div>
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
                const rawMaxStock = item?.availableStock ?? item?.stockQuantity;
                const maxStock =
                  rawMaxStock !== null && rawMaxStock !== undefined
                    ? Number(rawMaxStock)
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

          {/* Guest Contact (shown only when checking out without an account) */}
          {!isAuthenticated && (
            <section
              aria-labelledby="guest-contact-heading"
              className="bg-surface-container rounded-lg p-5 sm:p-6 flex flex-col gap-gutter-md"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2
                  id="guest-contact-heading"
                  className="text-title-lg text-on-surface text-start inline-flex items-center gap-2"
                >
                  <User className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                  <span>{t('checkout.guestHeading')}</span>
                </h2>
                <p className="text-label-sm text-on-surface-variant">
                  {t('checkout.guestSignInPrompt')}{' '}
                  <Link
                    to="/auth"
                    state={{ from: '/cart' }}
                    className="text-primary font-semibold hover:underline"
                  >
                    {t('header.signIn')}
                  </Link>
                </p>
              </div>

              <div className="bg-surface border border-outline-variant rounded-lg p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-3 gap-gutter-md items-start">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="guest-name" className="text-label-md text-on-surface text-start">
                    {t('checkout.guestName')}
                  </label>
                  <input
                    id="guest-name"
                    type="text"
                    autoComplete="name"
                    value={guestName}
                    onChange={(event) => onGuestNameChange?.(event.target.value)}
                    aria-invalid={Boolean(errors.guestName)}
                    aria-describedby={errors.guestName ? 'guest-name-error' : undefined}
                    className={inputClass('guestName')}
                  />
                  <FieldError id="guest-name-error" message={errors.guestName} />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="guest-email" className="text-label-md text-on-surface text-start">
                    {t('checkout.guestEmail')}
                  </label>
                  <input
                    id="guest-email"
                    type="email"
                    dir="ltr"
                    autoComplete="email"
                    value={guestEmail}
                    onChange={(event) => onGuestEmailChange?.(event.target.value)}
                    placeholder="name@example.com"
                    aria-invalid={Boolean(errors.guestEmail)}
                    aria-describedby={errors.guestEmail ? 'guest-email-error' : undefined}
                    className={inputClass('guestEmail')}
                  />
                  <FieldError id="guest-email-error" message={errors.guestEmail} />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="guest-phone" className="text-label-md text-on-surface text-start">
                    {t('checkout.guestPhone')}
                  </label>
                  <input
                    id="guest-phone"
                    type="tel"
                    dir="ltr"
                    autoComplete="tel"
                    value={guestPhone}
                    onChange={(event) => onGuestPhoneChange?.(event.target.value)}
                    placeholder="+212 6 00 00 00 00"
                    aria-invalid={Boolean(errors.guestPhone)}
                    aria-describedby={errors.guestPhone ? 'guest-phone-error' : undefined}
                    className={inputClass('guestPhone', 'tabular-nums')}
                  />
                  <FieldError id="guest-phone-error" message={errors.guestPhone} />
                </div>
              </div>
            </section>
          )}

          {/* Shipping Details */}
          <section
            aria-labelledby="shipping-heading"
            className="bg-surface-container rounded-lg p-5 sm:p-6 flex flex-col gap-gutter-md"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="shipping-heading" className="text-title-lg text-on-surface text-start">
                {t('checkout.shippingHeading')}
              </h2>

              {hasSavedAddresses && (
                <button
                  type="button"
                  onClick={() => onToggleNewAddressForm?.(!showNewAddressForm)}
                  className="px-3.5 py-1.5 rounded border border-outline-variant bg-surface hover:border-primary hover:text-primary text-on-surface text-label-md inline-flex items-center gap-1.5 transition-colors duration-120 shrink-0"
                >
                  {showNewAddressForm ? (
                    <>
                      <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{t('checkout.useSavedList')}</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{t('checkout.useNewAddress')}</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {/* Selectable Saved Address Cards */}
            {hasSavedAddresses && !shouldShowForm && (
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {safeAddresses.map((addr) => {
                    const isSelected =
                      selectedAddressId !== null &&
                      String(selectedAddressId) === String(addr.id);
                    const street = addr.addressLine || addr.street || '';
                    const locationLine = formatAddressLocation(addr);

                    return (
                      <button
                        key={addr.id}
                        type="button"
                        onClick={() => onSelectAddress?.(addr.id)}
                        aria-pressed={isSelected}
                        className={`p-4 rounded-lg border text-start transition-colors duration-120 flex items-start gap-3 ${
                          isSelected
                            ? 'border-primary bg-primary-container/55 ring-1 ring-primary/20'
                            : 'border-outline-variant bg-surface hover:border-outline'
                        }`}
                      >
                        <span
                          className={`mt-0.5 w-4 h-4 rounded-full border inline-flex items-center justify-center shrink-0 transition-colors duration-120 ${
                            isSelected ? 'border-primary bg-surface' : 'border-outline bg-surface'
                          }`}
                          aria-hidden="true"
                        >
                          {isSelected && <span className="w-2 h-2 rounded-full bg-primary" />}
                        </span>

                        <span className="min-w-0 flex-1 flex flex-col gap-1">
                          <span className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-label-lg font-semibold text-on-surface truncate">
                              {addr.label || addr.city}
                            </span>
                            {addr.isDefault && (
                              <span className="px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-label-sm font-semibold shrink-0">
                                {t('account.defaultBadge')}
                              </span>
                            )}
                          </span>

                          {addr.recipientName && (
                            <span className="text-body-md font-medium text-on-surface truncate">
                              {addr.recipientName}
                            </span>
                          )}

                          {addr.phone && (
                            <span
                              className="text-label-sm text-on-surface-variant tabular-nums"
                              dir="ltr"
                            >
                              {addr.phone}
                            </span>
                          )}

                          {street && (
                            <span className="text-body-md text-on-surface-variant break-words">
                              {street}
                            </span>
                          )}

                          {locationLine && (
                            <span className="text-label-sm text-on-surface-variant tabular-nums">
                              {locationLine}
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {estimatedDelivery && (
                  <div className="px-3.5 py-2.5 rounded-md bg-surface border border-outline-variant text-body-md text-on-surface inline-flex items-center gap-2 self-start">
                    <Truck className="w-4 h-4 text-secondary shrink-0 rtl-flip" aria-hidden="true" />
                    <span className="tabular-nums">{estimatedDelivery}</span>
                  </div>
                )}

                <FieldError id="checkout-city-error" message={errors.shippingCity} />
                <FieldError id="checkout-address-error" message={errors.shippingAddress} />
              </div>
            )}

            {/* New / Editable Shipping Address Form */}
            {shouldShowForm && (
              <div className="bg-surface border border-outline-variant rounded-lg p-4 sm:p-5 flex flex-col gap-gutter-md">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md items-start">
                  {/* Row 1: City | Region */}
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
                    <FieldError id="checkout-city-error" message={errors.shippingCity} />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="checkout-region" className="text-label-md text-on-surface text-start">
                      {t('checkout.region')}
                    </label>
                    <select
                      id="checkout-region"
                      value={shippingRegion}
                      onChange={(event) => onRegionChange?.(event.target.value)}
                      aria-invalid={Boolean(errors.shippingRegion)}
                      aria-describedby={errors.shippingRegion ? 'checkout-region-error' : undefined}
                      className={inputClass('shippingRegion')}
                    >
                      <option value="">{t('checkout.selectRegion')}</option>
                      {safeRegions.map((entry) => {
                        const opt = getRegionOption(entry);
                        return opt.value ? (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ) : null;
                      })}
                    </select>
                    <FieldError id="checkout-region-error" message={errors.shippingRegion} />
                  </div>

                  {/* Row 2: ZIP / Postal Code | Address Label */}
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="checkout-zip" className="text-label-md text-on-surface text-start">
                      {t('checkout.zipCode')}
                    </label>
                    <input
                      id="checkout-zip"
                      type="text"
                      dir="ltr"
                      inputMode="numeric"
                      autoComplete="postal-code"
                      value={shippingZipCode}
                      onChange={(event) => onZipCodeChange?.(event.target.value)}
                      placeholder={t('checkout.zipCodePlaceholder')}
                      aria-invalid={Boolean(errors.shippingZipCode)}
                      aria-describedby={errors.shippingZipCode ? 'checkout-zip-error' : undefined}
                      className={inputClass('shippingZipCode', 'tabular-nums')}
                    />
                    <FieldError id="checkout-zip-error" message={errors.shippingZipCode} />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="checkout-address-label"
                      className="text-label-md text-on-surface text-start flex items-center justify-between gap-2"
                    >
                      <span>{t('checkout.addressLabelField')}</span>
                      <span className="text-label-sm font-normal text-on-surface-variant">
                        {t('common.optional')}
                      </span>
                    </label>
                    <input
                      id="checkout-address-label"
                      type="text"
                      value={addressLabel}
                      onChange={(event) => onAddressLabelChange?.(event.target.value)}
                      placeholder={t('checkout.addressLabelPlaceholder')}
                      aria-invalid={Boolean(errors.addressLabel)}
                      aria-describedby={errors.addressLabel ? 'checkout-address-label-error' : undefined}
                      className={inputClass('addressLabel')}
                    />
                    <FieldError id="checkout-address-label-error" message={errors.addressLabel} />
                  </div>

                  {/* Row 3: Street Address (full width) */}
                  <div className="flex flex-col gap-1.5 sm:col-span-2">
                    <label htmlFor="checkout-address" className="text-label-md text-on-surface text-start">
                      {t('checkout.addressLabel')}
                    </label>
                    <textarea
                      id="checkout-address"
                      rows={2}
                      value={shippingAddress}
                      onChange={(event) => onAddressChange?.(event.target.value)}
                      placeholder={t('checkout.addressPlaceholder')}
                      aria-invalid={Boolean(errors.shippingAddress)}
                      aria-describedby={errors.shippingAddress ? 'checkout-address-error' : undefined}
                      className={inputClass('shippingAddress')}
                    />
                    <FieldError id="checkout-address-error" message={errors.shippingAddress} />
                  </div>

                  {/* Row 4: Recipient Name | Phone (only shown when saving address) */}
                  {saveAddress && (
                    <>
                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor="checkout-recipient-name"
                          className="text-label-md text-on-surface text-start"
                        >
                          {t('checkout.recipientName')}
                        </label>
                        <input
                          id="checkout-recipient-name"
                          type="text"
                          autoComplete="name"
                          value={recipientName}
                          onChange={(event) => onRecipientNameChange?.(event.target.value)}
                          aria-invalid={Boolean(errors.recipientName)}
                          aria-describedby={
                            errors.recipientName ? 'checkout-recipient-name-error' : undefined
                          }
                          className={inputClass('recipientName')}
                        />
                        <FieldError
                          id="checkout-recipient-name-error"
                          message={errors.recipientName}
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor="checkout-recipient-phone"
                          className="text-label-md text-on-surface text-start"
                        >
                          {t('checkout.recipientPhone')}
                        </label>
                        <input
                          id="checkout-recipient-phone"
                          type="tel"
                          dir="ltr"
                          autoComplete="tel"
                          value={recipientPhone}
                          onChange={(event) => onRecipientPhoneChange?.(event.target.value)}
                          placeholder="+212 6 00 00 00 00"
                          aria-invalid={Boolean(errors.recipientPhone)}
                          aria-describedby={
                            errors.recipientPhone ? 'checkout-recipient-phone-error' : undefined
                          }
                          className={inputClass('recipientPhone', 'tabular-nums')}
                        />
                        <FieldError
                          id="checkout-recipient-phone-error"
                          message={errors.recipientPhone}
                        />
                      </div>
                    </>
                  )}
                </div>

                {estimatedDelivery && (
                  <div className="px-3.5 py-2.5 rounded-md bg-secondary-container/70 text-on-secondary-container text-label-md inline-flex items-center gap-2 self-start">
                    <Truck className="w-4 h-4 shrink-0 rtl-flip" aria-hidden="true" />
                    <span className="tabular-nums">
                      {t('checkout.estimatedDelivery')}: {estimatedDelivery}
                    </span>
                  </div>
                )}

                {/* Save / Default Address Checkbox Strip (authenticated users only) */}
                {isAuthenticated && (
                  <div className="pt-3 border-t border-outline-variant flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6">
                    <label className="inline-flex items-center gap-2.5 text-body-md text-on-surface cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={Boolean(saveAddress)}
                        onChange={(event) => onSaveAddressChange?.(event.target.checked)}
                        className="w-4 h-4 rounded accent-primary shrink-0"
                      />
                      <span>{t('checkout.saveAddressToggle')}</span>
                    </label>

                    <label
                      className={`inline-flex items-center gap-2.5 text-body-md select-none ${
                        saveAddress
                          ? 'text-on-surface cursor-pointer'
                          : 'text-on-surface-variant/60 cursor-not-allowed'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(saveAddress && makeDefaultAddress)}
                        disabled={!saveAddress}
                        onChange={(event) => onMakeDefaultChange?.(event.target.checked)}
                        className="w-4 h-4 rounded accent-primary shrink-0 disabled:opacity-50"
                      />
                      <span>{t('checkout.makeDefaultToggle')}</span>
                    </label>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Gift Wrapping Option */}
          <section
            aria-labelledby="gift-wrap-heading"
            className="bg-surface-container rounded-lg p-5 sm:p-6 flex flex-col gap-3"
          >
            <label className="flex items-start gap-3 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={Boolean(giftWrap)}
                onChange={(event) => onGiftWrapChange?.(event.target.checked)}
                className="mt-1 w-4 h-4 rounded accent-primary shrink-0"
              />
              <span className="flex-1 min-w-0 flex flex-col gap-0.5 text-start">
                <span className="flex flex-wrap items-center gap-2">
                  <Gift className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                  <span id="gift-wrap-heading" className="text-title-md text-on-surface">
                    {t('checkout.giftWrapLabel')}
                  </span>
                  <span
                    className="px-2 py-0.5 rounded-full bg-surface border border-outline-variant text-label-sm font-semibold text-on-surface tabular-nums"
                    dir="ltr"
                  >
                    +{formatMad(numericGiftFee)}
                  </span>
                </span>
                <span className="text-body-md text-on-surface-variant">
                  {t('checkout.giftWrapNote')}
                </span>
              </span>
            </label>

            {giftWrap && (
              <div className="flex flex-col gap-1.5 ps-7">
                <label
                  htmlFor="checkout-gift-note"
                  className="text-label-md text-on-surface text-start flex items-center justify-between gap-2"
                >
                  <span>{t('checkout.giftNoteLabel')}</span>
                  <span className="text-label-sm font-normal text-on-surface-variant">
                    {t('common.optional')}
                  </span>
                </label>
                <textarea
                  id="checkout-gift-note"
                  rows={2}
                  maxLength={250}
                  value={giftNote}
                  onChange={(event) => onGiftNoteChange?.(event.target.value)}
                  className={inputClass('giftNote')}
                />
              </div>
            )}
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

          {/* Free-Shipping Progress Bar */}
          <div className="bg-surface border border-outline-variant rounded-md p-3 flex flex-col gap-2">
            <div className="flex items-start gap-2">
              <Truck
                className={`w-4 h-4 shrink-0 mt-0.5 rtl-flip ${
                  freeShippingUnlocked ? 'text-secondary' : 'text-primary'
                }`}
                aria-hidden="true"
              />
              <p
                className={`text-label-sm font-semibold text-start leading-snug ${
                  freeShippingUnlocked ? 'text-secondary' : 'text-on-surface'
                }`}
              >
                {freeShippingUnlocked
                  ? t('cart.freeShippingUnlocked')
                  : t('cart.freeShippingRemaining', { amount: formatMad(remaining) })}
              </p>
            </div>

            <div
              role="progressbar"
              aria-valuenow={progressPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={
                freeShippingUnlocked
                  ? t('cart.freeShippingUnlocked')
                  : t('cart.freeShippingRemaining', { amount: formatMad(remaining) })
              }
              className="h-2 rounded-full bg-surface-container overflow-hidden"
            >
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  freeShippingUnlocked ? 'bg-secondary' : 'bg-primary'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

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
              <span
                className={`text-label-lg tabular-nums ${
                  freeShippingUnlocked ? 'text-secondary font-semibold' : 'text-on-surface'
                }`}
                dir="ltr"
              >
                {effectiveShippingFee !== null ? formatMad(effectiveShippingFee) : '—'}
              </span>
            </div>
            {giftWrap && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-body-md text-on-surface-variant inline-flex items-center gap-1.5">
                  <Gift className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                  <span>{t('checkout.giftWrapLabel')}</span>
                </span>
                <span className="text-label-lg text-on-surface tabular-nums" dir="ltr">
                  {formatMad(numericGiftFee)}
                </span>
              </div>
            )}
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
