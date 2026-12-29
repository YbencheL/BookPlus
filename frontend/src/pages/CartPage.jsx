import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import CartView from '../components/CartView.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useI18n } from '../context/I18nContext.jsx';
import { getAddresses, getShippingCities, placeOrder } from '../lib/api.js';

function findCityEntry(cities, cityName) {
  if (!Array.isArray(cities) || cities.length === 0) return null;
  const target = String(cityName || '').trim().toLowerCase();
  if (target) {
    const exact = cities.find((item) => String(item.city || '').toLowerCase() === target);
    if (exact) return exact;
  }
  const other = cities.find((item) => String(item.city || '').toLowerCase() === 'other');
  return other || cities[0];
}

export default function CartPage() {
  const navigate = useNavigate();
  const { user, token, isAuthenticated, loading: authLoading } = useAuth();
  const {
    cart,
    loading: cartLoading,
    refreshCart,
    updateItemQuantity,
    removeItem,
    clearLocalCart,
  } = useCart();
  const { t } = useI18n();

  const [cities, setCities] = useState([]);
  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [shippingCity, setShippingCity] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [updatingItemId, setUpdatingItemId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const hasEditedShippingRef = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    getShippingCities({ signal: controller.signal })
      .then((list) => {
        const safeList = Array.isArray(list) ? list : [];
        setCities(safeList);
        setShippingCity((prev) => {
          if (prev || hasEditedShippingRef.current) return prev;
          const userCityMatch = safeList.find(
            (item) =>
              user?.city &&
              String(item.city || '').toLowerCase() === user.city.trim().toLowerCase(),
          );
          return userCityMatch?.city || safeList[0]?.city || '';
        });
      })
      .catch(() => {});
    return () => controller.abort();
  }, [user?.city]);

  useEffect(() => {
    if (!isAuthenticated || !token) {
      setAddresses([]);
      setSelectedAddressId('');
      return undefined;
    }

    const controller = new AbortController();
    getAddresses(token, { signal: controller.signal })
      .then((list) => {
        const safeList = Array.isArray(list) ? list : [];
        setAddresses(safeList);
        const preferred = safeList.find((addr) => addr.isDefault) || safeList[0] || null;
        if (preferred && !hasEditedShippingRef.current) {
          setSelectedAddressId(String(preferred.id));
          if (preferred.city) setShippingCity(preferred.city);
          if (preferred.addressLine) setShippingAddress(preferred.addressLine);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setAddresses([]);
        }
      });

    return () => controller.abort();
  }, [isAuthenticated, token]);

  const activeCity = useMemo(
    () => findCityEntry(cities, shippingCity),
    [cities, shippingCity],
  );
  const shippingFee = activeCity ? Number(activeCity.feeMad ?? 0) : 0;
  const estimatedDelivery = activeCity?.estimatedDelivery || '';

  function handleSelectAddress(nextId) {
    hasEditedShippingRef.current = true;
    const idStr = nextId === null || nextId === undefined ? '' : String(nextId);
    setSelectedAddressId(idStr);
    if (!idStr) return;

    const matched = addresses.find((addr) => String(addr.id) === idStr);
    if (matched) {
      if (matched.city) setShippingCity(matched.city);
      if (matched.addressLine) setShippingAddress(matched.addressLine);
      setFieldErrors({});
      setError('');
    }
  }

  function handleCityChange(nextCity) {
    hasEditedShippingRef.current = true;
    setShippingCity(nextCity);
    if (fieldErrors.shippingCity) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.shippingCity;
        return next;
      });
    }
    if (error) setError('');
  }

  function handleAddressChange(nextAddress) {
    hasEditedShippingRef.current = true;
    setShippingAddress(nextAddress);
    if (fieldErrors.shippingAddress) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.shippingAddress;
        return next;
      });
    }
    if (error) setError('');
  }

  async function handleUpdateQty(itemId, nextQuantity) {
    const qty = Number(nextQuantity);
    if (!Number.isFinite(qty) || qty < 1) return;

    setUpdatingItemId(itemId);
    setError('');
    try {
      await updateItemQuantity(itemId, qty);
    } catch (err) {
      setError(err.message || t('cart.updateError'));
    } finally {
      setUpdatingItemId(null);
    }
  }

  async function handleRemoveItem(itemId) {
    setUpdatingItemId(itemId);
    setError('');
    try {
      await removeItem(itemId);
    } catch (err) {
      setError(err.message || t('cart.updateError'));
    } finally {
      setUpdatingItemId(null);
    }
  }

  async function handleSubmitOrder(event) {
    if (event && typeof event.preventDefault === 'function') {
      event.preventDefault();
    }

    setError('');
    const nextFieldErrors = {};

    if (!cart?.items || cart.items.length === 0) {
      setError(t('checkout.errorEmpty'));
      return;
    }
    if (!shippingCity.trim()) {
      nextFieldErrors.shippingCity = t('checkout.errorCity');
    }
    if (!shippingAddress.trim()) {
      nextFieldErrors.shippingAddress = t('checkout.errorAddress');
    }

    setFieldErrors(nextFieldErrors);
    if (Object.keys(nextFieldErrors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      const order = await placeOrder(token, {
        paymentMethod,
        shippingCity: shippingCity.trim(),
        shippingAddress: shippingAddress.trim(),
      });
      clearLocalCart();
      refreshCart().catch(() => {});
      navigate(`/orders/${encodeURIComponent(order.orderNumber)}?placed=1`, {
        replace: true,
      });
    } catch (err) {
      if (err.fieldErrors && typeof err.fieldErrors === 'object') {
        setFieldErrors(err.fieldErrors);
      }
      setError(err.message || t('common.somethingWentWrong'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <CartView
      isAuthenticated={isAuthenticated}
      loading={authLoading || cartLoading}
      cart={cart}
      updatingItemId={updatingItemId}
      onUpdateQty={handleUpdateQty}
      onRemoveItem={handleRemoveItem}
      cities={cities}
      addresses={addresses}
      selectedAddressId={selectedAddressId}
      onSelectAddress={handleSelectAddress}
      shippingCity={shippingCity}
      onCityChange={handleCityChange}
      shippingAddress={shippingAddress}
      onAddressChange={handleAddressChange}
      paymentMethod={paymentMethod}
      onPaymentChange={setPaymentMethod}
      shippingFee={shippingFee}
      estimatedDelivery={estimatedDelivery}
      onSubmitOrder={handleSubmitOrder}
      submitting={submitting}
      error={error}
      fieldErrors={fieldErrors}
      t={t}
    />
  );
}
