import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import CartView from '../components/CartView.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useI18n } from '../context/I18nContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import {
  createAddress,
  getAddresses,
  getShippingCities,
  placeGuestOrder,
  placeOrder,
} from '../lib/api.js';
import { MOROCCO_REGIONS } from '../lib/format.js';
import { isValidEmail, normalizeEmail } from '../lib/validation.js';

const GIFT_WRAP_FEE_MAD = 15;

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
  const { showToast } = useToast();

  const [cities, setCities] = useState([]);
  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [shippingCity, setShippingCity] = useState('');
  const [shippingRegion, setShippingRegion] = useState('');
  const [shippingZipCode, setShippingZipCode] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [addressLabel, setAddressLabel] = useState('Home');
  const [recipientName, setRecipientName] = useState(() => user?.fullName || '');
  const [recipientPhone, setRecipientPhone] = useState(() => user?.phone || '');
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [giftWrap, setGiftWrap] = useState(false);
  const [giftNote, setGiftNote] = useState('');
  const [saveAddress, setSaveAddress] = useState(true);
  const [makeDefaultAddress, setMakeDefaultAddress] = useState(true);
  const [showNewAddressForm, setShowNewAddressForm] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [updatingItemId, setUpdatingItemId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const hasEditedShippingRef = useRef(false);

  useEffect(() => {
    if (user) {
      setRecipientName((prev) => prev || user.fullName || '');
      setRecipientPhone((prev) => prev || user.phone || '');
    }
  }, [user]);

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
      setShowNewAddressForm(true);
      setSaveAddress(true);
      setMakeDefaultAddress(true);
      return undefined;
    }

    const controller = new AbortController();
    getAddresses(token, { signal: controller.signal })
      .then((list) => {
        const safeList = Array.isArray(list) ? list : [];
        setAddresses(safeList);
        if (safeList.length === 0) {
          setSelectedAddressId('');
          if (!hasEditedShippingRef.current) {
            setShowNewAddressForm(true);
            setSaveAddress(true);
            setMakeDefaultAddress(true);
          }
          return;
        }

        const preferred = safeList.find((addr) => addr.isDefault) || safeList[0] || null;
        if (preferred && !hasEditedShippingRef.current) {
          setSelectedAddressId(String(preferred.id));
          if (preferred.city) setShippingCity(preferred.city);
          setShippingRegion(preferred.region || '');
          setShippingZipCode(preferred.zipCode || '');
          if (preferred.addressLine) setShippingAddress(preferred.addressLine);
          setShowNewAddressForm(false);
          setSaveAddress(false);
          setMakeDefaultAddress(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setAddresses([]);
          setShowNewAddressForm(true);
          setSaveAddress(true);
          setMakeDefaultAddress(true);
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
      setShippingRegion(matched.region || '');
      setShippingZipCode(matched.zipCode || '');
      if (matched.addressLine) setShippingAddress(matched.addressLine);
      setShowNewAddressForm(false);
      setFieldErrors({});
      setError('');
    }
  }

  function handleToggleNewAddressForm(next) {
    hasEditedShippingRef.current = true;
    const shouldOpen = typeof next === 'boolean' ? next : !showNewAddressForm;
    setShowNewAddressForm(shouldOpen);
    setFieldErrors({});
    setError('');

    if (shouldOpen) {
      setSelectedAddressId('');
      setShippingRegion('');
      setShippingZipCode('');
      setShippingAddress('');
      if (addresses.length === 0) {
        setSaveAddress(true);
        setMakeDefaultAddress(true);
      }
    } else if (addresses.length > 0) {
      const preferred =
        addresses.find((addr) => String(addr.id) === selectedAddressId) ||
        addresses.find((addr) => addr.isDefault) ||
        addresses[0];
      if (preferred) {
        setSelectedAddressId(String(preferred.id));
        if (preferred.city) setShippingCity(preferred.city);
        setShippingRegion(preferred.region || '');
        setShippingZipCode(preferred.zipCode || '');
        if (preferred.addressLine) setShippingAddress(preferred.addressLine);
      }
    }
  }

  function handleRegionChange(nextRegion) {
    hasEditedShippingRef.current = true;
    setShippingRegion(nextRegion);
    if (error) setError('');
  }

  function handleZipCodeChange(nextZip) {
    hasEditedShippingRef.current = true;
    setShippingZipCode(nextZip);
    if (error) setError('');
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
    if (!isAuthenticated) {
      if (!guestName.trim()) {
        nextFieldErrors.guestName = t('auth.errors.fullNameRequired');
      }
      const normalizedGuestEmail = normalizeEmail(guestEmail);
      if (!normalizedGuestEmail) {
        nextFieldErrors.guestEmail = t('auth.errors.emailRequired');
      } else if (!isValidEmail(normalizedGuestEmail)) {
        nextFieldErrors.guestEmail = t('auth.invalidEmail');
      }
      if (!guestPhone.trim()) {
        nextFieldErrors.guestPhone = t('checkout.guestPhoneRequired');
      }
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
      const combinedShippingAddress = [
        shippingAddress.trim(),
        shippingZipCode.trim(),
        shippingRegion.trim(),
      ]
        .filter(Boolean)
        .join(', ');

      const giftPayload = {
        giftWrap: Boolean(giftWrap),
        giftNote: giftWrap && giftNote.trim() ? giftNote.trim() : null,
      };

      if (!isAuthenticated) {
        const normalizedGuestEmail = normalizeEmail(guestEmail);
        const order = await placeGuestOrder({
          guestName: guestName.trim(),
          guestEmail: normalizedGuestEmail,
          guestPhone: guestPhone.trim(),
          paymentMethod,
          shippingCity: shippingCity.trim(),
          shippingAddress: combinedShippingAddress,
          items: cart.items.map((item) => ({
            bookId: item.bookId,
            quantity: item.quantity,
          })),
          ...giftPayload,
        });
        clearLocalCart();
        navigate(
          `/orders/${encodeURIComponent(order.orderNumber)}?placed=1&email=${encodeURIComponent(normalizedGuestEmail)}`,
          { replace: true },
        );
        return;
      }

      if (showNewAddressForm && saveAddress) {
        try {
          await createAddress(token, {
            label: addressLabel.trim() || 'Home',
            recipientName: recipientName.trim() || user?.fullName || '',
            phone: recipientPhone.trim() || user?.phone || '',
            city: shippingCity.trim(),
            region: shippingRegion.trim() || null,
            zipCode: shippingZipCode.trim() || null,
            addressLine: shippingAddress.trim(),
            isDefault: Boolean(makeDefaultAddress),
          });
        } catch (addrErr) {
          showToast({
            message: addrErr.message || t('common.somethingWentWrong'),
            variant: 'error',
          });
        }
      }

      const order = await placeOrder(token, {
        paymentMethod,
        shippingCity: shippingCity.trim(),
        shippingAddress: combinedShippingAddress,
        ...giftPayload,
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
      regions={MOROCCO_REGIONS}
      addresses={addresses}
      selectedAddressId={selectedAddressId}
      onSelectAddress={handleSelectAddress}
      shippingCity={shippingCity}
      onCityChange={handleCityChange}
      shippingRegion={shippingRegion}
      onRegionChange={handleRegionChange}
      shippingZipCode={shippingZipCode}
      onZipCodeChange={handleZipCodeChange}
      shippingAddress={shippingAddress}
      onAddressChange={handleAddressChange}
      addressLabel={addressLabel}
      onAddressLabelChange={setAddressLabel}
      recipientName={recipientName}
      onRecipientNameChange={setRecipientName}
      recipientPhone={recipientPhone}
      onRecipientPhoneChange={setRecipientPhone}
      guestName={guestName}
      onGuestNameChange={(val) => {
        setGuestName(val);
        if (fieldErrors.guestName) {
          setFieldErrors((prev) => {
            const next = { ...prev };
            delete next.guestName;
            return next;
          });
        }
        if (error) setError('');
      }}
      guestEmail={guestEmail}
      onGuestEmailChange={(val) => {
        setGuestEmail(val);
        if (fieldErrors.guestEmail) {
          setFieldErrors((prev) => {
            const next = { ...prev };
            delete next.guestEmail;
            return next;
          });
        }
        if (error) setError('');
      }}
      guestPhone={guestPhone}
      onGuestPhoneChange={(val) => {
        setGuestPhone(val);
        if (fieldErrors.guestPhone) {
          setFieldErrors((prev) => {
            const next = { ...prev };
            delete next.guestPhone;
            return next;
          });
        }
        if (error) setError('');
      }}
      giftWrap={giftWrap}
      onGiftWrapChange={setGiftWrap}
      giftWrapFee={giftWrap ? GIFT_WRAP_FEE_MAD : 0}
      giftNote={giftNote}
      onGiftNoteChange={setGiftNote}
      saveAddress={saveAddress}
      onSaveAddressChange={setSaveAddress}
      makeDefaultAddress={makeDefaultAddress}
      onMakeDefaultChange={setMakeDefaultAddress}
      showNewAddressForm={showNewAddressForm}
      onToggleNewAddressForm={handleToggleNewAddressForm}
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
