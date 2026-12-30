import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import AccountView from '../components/AccountView.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useI18n } from '../context/I18nContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import {
  createAddress,
  createReadingList,
  deleteAddress,
  deleteReadingList,
  exportFavorites,
  exportReadingList,
  getAddresses,
  getMyOrders,
  getNotifications,
  getReadingLists,
  getShippingCities,
  getWishlist,
  markAllNotificationsRead,
  markNotificationRead,
  removeBookFromReadingList,
  removeFromWishlist,
  setDefaultAddress,
  updateProfile,
} from '../lib/api.js';

const VALID_TABS = new Set([
  'profile',
  'orders',
  'wishlist',
  'lists',
  'addresses',
  'notifications',
  'preferences',
]);

function triggerBlobDownload(blob, filename) {
  const objectUrl = window.URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 1000);
  }
}

function createProfileForm(user, locale) {
  const defaultLang = ['EN', 'FR', 'AR'].includes(locale?.toUpperCase())
    ? locale.toUpperCase()
    : 'FR';

  return {
    fullName: user?.fullName || '',
    phone: user?.phone || '',
    city: user?.city || '',
    preferredLanguage: user?.preferredLanguage || defaultLang,
  };
}

function createEmptyAddressForm(user) {
  return {
    label: '',
    recipientName: user?.fullName || '',
    phone: user?.phone || '',
    city: user?.city || 'Casablanca',
    addressLine: '',
    isDefault: false,
  };
}

export default function AccountPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, token, isAuthenticated, loading: authLoading, logout, updateUser } = useAuth();
  const { addItem, clearLocalCart } = useCart();
  const { locale, setLocale, languages, t } = useI18n();
  const { theme, setTheme } = useTheme();

  const rawTab = searchParams.get('tab') || 'profile';
  const activeTab = VALID_TABS.has(rawTab) ? rawTab : 'profile';

  const [profileForm, setProfileForm] = useState(() => createProfileForm(user, locale));
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState(false);
  const [profileError, setProfileError] = useState('');

  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState('');

  const [wishlist, setWishlist] = useState([]);
  const [wishlistLoading, setWishlistLoading] = useState(false);
  const [wishlistError, setWishlistError] = useState('');
  const [exportingFormat, setExportingFormat] = useState(null);
  const [exportError, setExportError] = useState('');

  const [lists, setLists] = useState([]);
  const [listsLoading, setListsLoading] = useState(false);
  const [listsError, setListsError] = useState('');
  const [listsCreating, setListsCreating] = useState(false);
  const [listsExportingId, setListsExportingId] = useState(null);

  const [addresses, setAddresses] = useState([]);
  const [addressesLoading, setAddressesLoading] = useState(false);
  const [addressesError, setAddressesError] = useState('');
  const [addressForm, setAddressForm] = useState(() => createEmptyAddressForm(user));
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [addressSaving, setAddressSaving] = useState(false);

  const [cities, setCities] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [notifUnreadOverride, setNotifUnreadOverride] = useState(null);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notice, setNotice] = useState('');
  const noticeTimerRef = useRef(null);

  const showNotice = useCallback((message) => {
    setNotice(message);
    if (noticeTimerRef.current) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => setNotice(''), 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (user) {
      setProfileForm(createProfileForm(user, locale));
      setAddressForm((prev) => ({
        ...prev,
        recipientName: prev.recipientName || user.fullName || '',
        phone: prev.phone || user.phone || '',
        city: prev.city || user.city || 'Casablanca',
      }));
    }
  }, [user, locale]);

  useEffect(() => {
    const controller = new AbortController();
    getShippingCities({ signal: controller.signal })
      .then((list) => setCities(Array.isArray(list) ? list : []))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const loadOrders = useCallback(
    async (signal) => {
      if (!isAuthenticated || !token) return;
      setOrdersLoading(true);
      setOrdersError('');
      try {
        const data = await getMyOrders(token, { signal });
        if (!signal?.aborted) {
          setOrders(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        if (err.name === 'AbortError') return;
        if (!signal?.aborted) {
          setOrdersError(err.message || t('common.somethingWentWrong'));
        }
      } finally {
        if (!signal?.aborted) {
          setOrdersLoading(false);
        }
      }
    },
    [isAuthenticated, token, t],
  );

  const loadWishlist = useCallback(
    async (signal) => {
      if (!isAuthenticated || !token) return;
      setWishlistLoading(true);
      setWishlistError('');
      try {
        const data = await getWishlist(token, { signal });
        if (!signal?.aborted) {
          setWishlist(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        if (err.name === 'AbortError') return;
        if (!signal?.aborted) {
          setWishlistError(err.message || t('common.somethingWentWrong'));
        }
      } finally {
        if (!signal?.aborted) {
          setWishlistLoading(false);
        }
      }
    },
    [isAuthenticated, token, t],
  );

  const loadLists = useCallback(
    async (signal) => {
      if (!isAuthenticated || !token) return;
      setListsLoading(true);
      setListsError('');
      try {
        const data = await getReadingLists(token, { signal });
        if (!signal?.aborted) {
          setLists(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        if (err.name === 'AbortError') return;
        if (!signal?.aborted) {
          setListsError(err.message || t('common.somethingWentWrong'));
        }
      } finally {
        if (!signal?.aborted) {
          setListsLoading(false);
        }
      }
    },
    [isAuthenticated, token, t],
  );

  const loadAddresses = useCallback(
    async (signal) => {
      if (!isAuthenticated || !token) return;
      setAddressesLoading(true);
      setAddressesError('');
      try {
        const data = await getAddresses(token, { signal });
        if (!signal?.aborted) {
          setAddresses(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        if (err.name === 'AbortError') return;
        if (!signal?.aborted) {
          setAddressesError(err.message || t('common.somethingWentWrong'));
        }
      } finally {
        if (!signal?.aborted) {
          setAddressesLoading(false);
        }
      }
    },
    [isAuthenticated, token, t],
  );

  useEffect(() => {
    if (authLoading || !isAuthenticated || !token) return undefined;
    const controller = new AbortController();

    if (activeTab === 'orders') {
      loadOrders(controller.signal);
    } else if (activeTab === 'wishlist') {
      loadWishlist(controller.signal);
    } else if (activeTab === 'lists') {
      loadLists(controller.signal);
    } else if (activeTab === 'addresses') {
      loadAddresses(controller.signal);
    }

    return () => controller.abort();
  }, [
    authLoading,
    isAuthenticated,
    token,
    activeTab,
    loadOrders,
    loadWishlist,
    loadLists,
    loadAddresses,
  ]);

  if (!authLoading && !isAuthenticated) {
    return (
      <Navigate
        to="/auth"
        state={{ from: `${location.pathname}${location.search}` }}
        replace
      />
    );
  }

  function handleTabChange(nextTab) {
    const target = VALID_TABS.has(nextTab) ? nextTab : 'profile';
    setProfileSuccess(false);
    setProfileError('');
    setExportError('');
    setNotice('');
    const nextParams = new URLSearchParams(searchParams);
    if (target === 'profile') {
      nextParams.delete('tab');
    } else {
      nextParams.set('tab', target);
    }
    setSearchParams(nextParams, { replace: true });
  }

  function handleProfileFieldChange(field, value) {
    setProfileForm((prev) => ({ ...prev, [field]: value }));
    if (profileSuccess) setProfileSuccess(false);
    if (profileError) setProfileError('');
  }

  async function handleProfileSubmit(event) {
    if (event && typeof event.preventDefault === 'function') {
      event.preventDefault();
    }

    setProfileError('');
    setProfileSuccess(false);
    setProfileSaving(true);
    try {
      const updated = await updateProfile(token, {
        fullName: profileForm.fullName.trim(),
        phone: profileForm.phone.trim() || null,
        city: profileForm.city.trim() || null,
        preferredLanguage: profileForm.preferredLanguage || null,
      });
      if (updated) {
        updateUser(updated);
        const langCode = String(updated.preferredLanguage || '').toLowerCase();
        if (['en', 'fr', 'ar'].includes(langCode) && langCode !== locale) {
          setLocale(langCode);
        }
      }
      setProfileSuccess(true);
    } catch (err) {
      setProfileError(err.message || t('common.somethingWentWrong'));
    } finally {
      setProfileSaving(false);
    }
  }

  async function handleRemoveWishlist(bookId) {
    setWishlistError('');
    try {
      await removeFromWishlist(token, bookId);
      setWishlist((prev) => prev.filter((item) => item.id !== bookId));
    } catch (err) {
      setWishlistError(err.message || t('common.somethingWentWrong'));
    }
  }

  async function handleAddWishlistToCart(bookOrId) {
    const bookId =
      bookOrId && typeof bookOrId === 'object'
        ? bookOrId.bookId ?? bookOrId.id
        : bookOrId;
    if (bookId === undefined || bookId === null) return;

    setWishlistError('');
    try {
      await addItem(bookId, 1);
      showNotice(t('account.wishlistAddedToCart'));
    } catch (err) {
      setWishlistError(err.message || t('cart.updateError'));
    }
  }

  async function handleExportFavorites(format = 'csv') {
    if (!token || exportingFormat) return;
    const normalizedFormat = String(format || 'csv').toLowerCase() === 'pdf' ? 'pdf' : 'csv';
    setExportError('');
    setExportingFormat(normalizedFormat);
    try {
      const { blob, filename } = await exportFavorites(token, normalizedFormat);
      triggerBlobDownload(blob, filename || `bookme-favorites.${normalizedFormat}`);
      showNotice(t('account.exportSuccess'));
    } catch (err) {
      setExportError(err.message || t('account.exportError'));
    } finally {
      setExportingFormat(null);
    }
  }

  async function handleCreateList(payloadOrName, maybeDescription) {
    if (!token || listsCreating) return false;
    const name = (
      typeof payloadOrName === 'string' ? payloadOrName : payloadOrName?.name || ''
    ).trim();
    const description = (
      typeof payloadOrName === 'string'
        ? maybeDescription || ''
        : payloadOrName?.description || ''
    ).trim();
    if (!name) return false;

    setListsError('');
    setListsCreating(true);
    try {
      const created = await createReadingList(token, {
        name,
        description: description || null,
      });
      if (created && created.id !== undefined) {
        setLists((prev) => [created, ...prev]);
      } else {
        await loadLists();
      }
      return true;
    } catch (err) {
      setListsError(err.message || t('common.somethingWentWrong'));
      return false;
    } finally {
      setListsCreating(false);
    }
  }

  async function handleDeleteList(listId) {
    if (!token || listId === undefined || listId === null) return;
    setListsError('');
    try {
      await deleteReadingList(token, listId);
      setLists((prev) => prev.filter((list) => String(list.id) !== String(listId)));
    } catch (err) {
      setListsError(err.message || t('common.somethingWentWrong'));
    }
  }

  async function handleRemoveBookFromList(listId, bookId) {
    if (!token || listId === undefined || bookId === undefined) return;
    setListsError('');
    try {
      await removeBookFromReadingList(token, listId, bookId);
      setLists((prev) =>
        prev.map((list) => {
          if (String(list.id) !== String(listId)) return list;
          const nextBooks = Array.isArray(list.books)
            ? list.books.filter((book) => String(book.bookId ?? book.id) !== String(bookId))
            : list.books;
          return {
            ...list,
            books: nextBooks,
            bookCount: Array.isArray(nextBooks)
              ? nextBooks.length
              : typeof list.bookCount === 'number'
                ? Math.max(0, list.bookCount - 1)
                : list.bookCount,
          };
        }),
      );
    } catch (err) {
      setListsError(err.message || t('common.somethingWentWrong'));
    }
  }

  async function handleExportList(listId, format = 'pdf') {
    if (!token || listId === undefined || listId === null || listsExportingId !== null) return;
    const normalizedFormat = String(format || 'pdf').toLowerCase() === 'csv' ? 'csv' : 'pdf';
    setListsError('');
    setListsExportingId(`${listId}:${normalizedFormat}`);
    try {
      const { blob, filename } = await exportReadingList(token, listId, normalizedFormat);
      triggerBlobDownload(blob, filename || `bookme-list-${listId}.${normalizedFormat}`);
      showNotice(t('account.exportSuccess'));
    } catch (err) {
      setListsError(err.message || t('account.exportError'));
    } finally {
      setListsExportingId(null);
    }
  }

  function handleToggleAddressForm(next) {
    setShowAddressForm((prev) => (typeof next === 'boolean' ? next : !prev));
  }

  function handleAddressFieldChange(field, value) {
    setAddressForm((prev) => ({ ...prev, [field]: value }));
    if (addressesError) setAddressesError('');
  }

  async function handleAddressSubmit(event) {
    if (event && typeof event.preventDefault === 'function') {
      event.preventDefault();
    }

    const label = addressForm.label.trim();
    const recipientName = addressForm.recipientName.trim();
    const phone = addressForm.phone.trim();
    const city = addressForm.city.trim();
    const addressLine = addressForm.addressLine.trim();

    if (!label || !recipientName || !phone || !city || !addressLine) {
      setAddressesError(t('account.addressRequiredError'));
      return;
    }

    setAddressesError('');
    setAddressSaving(true);
    try {
      await createAddress(token, {
        label,
        recipientName,
        phone,
        city,
        addressLine,
        isDefault: Boolean(addressForm.isDefault),
      });
      await loadAddresses();
      setAddressForm(createEmptyAddressForm(user));
      setShowAddressForm(false);
      showNotice(t('account.addressCreated'));
    } catch (err) {
      setAddressesError(err.message || t('common.somethingWentWrong'));
    } finally {
      setAddressSaving(false);
    }
  }

  async function handleSetDefaultAddress(id) {
    setAddressesError('');
    try {
      await setDefaultAddress(token, id);
      await loadAddresses();
    } catch (err) {
      setAddressesError(err.message || t('common.somethingWentWrong'));
    }
  }

  const loadNotifications = useCallback(
    async (signal) => {
      if (!isAuthenticated || !token) return;
      setNotifLoading(true);
      try {
        const data = await getNotifications(token, { signal });
        if (signal?.aborted) return;
        if (Array.isArray(data)) {
          setNotifications(data);
          setNotifUnreadOverride(null);
        } else if (data && typeof data === 'object') {
          setNotifications(Array.isArray(data.items) ? data.items : []);
          setNotifUnreadOverride(
            typeof data.unreadCount === 'number' ? data.unreadCount : null,
          );
        }
      } catch (err) {
        if (err.name === 'AbortError') return;
        if (!signal?.aborted) {
          setNotifications([]);
          setNotifUnreadOverride(null);
        }
      } finally {
        if (!signal?.aborted) {
          setNotifLoading(false);
        }
      }
    },
    [isAuthenticated, token],
  );

  useEffect(() => {
    if (!isAuthenticated || !token) return undefined;
    const controller = new AbortController();
    loadNotifications(controller.signal);
    return () => controller.abort();
  }, [isAuthenticated, token, activeTab, loadNotifications]);

  async function handleMarkNotificationRead(id) {
    if (!token || id === undefined || id === null) return;
    try {
      await markNotificationRead(token, id);
      setNotifications((prev) =>
        prev.map((item) =>
          String(item.id) === String(id) ? { ...item, read: true, isRead: true } : item,
        ),
      );
      setNotifUnreadOverride((prev) => (typeof prev === 'number' ? Math.max(0, prev - 1) : null));
    } catch {
      // Leave current state intact on failure.
    }
  }

  async function handleMarkAllNotificationsRead() {
    if (!token) return;
    try {
      await markAllNotificationsRead(token);
      setNotifications((prev) => prev.map((item) => ({ ...item, read: true, isRead: true })));
      setNotifUnreadOverride(0);
    } catch {
      // Leave current state intact on failure.
    }
  }

  const unreadCount =
    typeof notifUnreadOverride === 'number'
      ? notifUnreadOverride
      : notifications.filter((item) => !item.read && !item.isRead).length;

  async function handleDeleteAddress(id) {
    setAddressesError('');
    try {
      await deleteAddress(token, id);
      await loadAddresses();
      showNotice(t('account.addressDeleted'));
    } catch (err) {
      setAddressesError(err.message || t('common.somethingWentWrong'));
    }
  }

  function handleLogout() {
    clearLocalCart();
    logout();
    navigate('/');
  }

  return (
    <>
      {notice && (
        <div
          role="status"
          className="mb-4 px-4 py-3 rounded bg-secondary-container text-on-secondary-container text-label-md"
        >
          {notice}
        </div>
      )}
      <AccountView
      user={user}
      activeTab={activeTab}
      onTabChange={handleTabChange}
      profileForm={profileForm}
      onProfileFieldChange={handleProfileFieldChange}
      onProfileSubmit={handleProfileSubmit}
      profileSaving={profileSaving}
      profileSuccess={profileSuccess ? t('account.profileSaved') : null}
      profileError={profileError}
      orders={orders}
      ordersLoading={ordersLoading}
      ordersError={ordersError}
      wishlist={wishlist}
      wishlistLoading={wishlistLoading}
      wishlistError={wishlistError}
      onRemoveWishlist={handleRemoveWishlist}
      onAddWishlistToCart={handleAddWishlistToCart}
      onExportFavorites={handleExportFavorites}
      exportingFormat={exportingFormat}
      exportError={exportError}
      lists={lists}
      listsLoading={listsLoading}
      listsError={listsError}
      listsCreating={listsCreating}
      listsExportingId={listsExportingId}
      onCreateList={handleCreateList}
      onDeleteList={handleDeleteList}
      onRemoveBookFromList={handleRemoveBookFromList}
      onExportList={handleExportList}
      addresses={addresses}
      addressesLoading={addressesLoading}
      addressesError={addressesError}
      addressForm={addressForm}
      showAddressForm={showAddressForm}
      onToggleAddressForm={handleToggleAddressForm}
      onAddressFieldChange={handleAddressFieldChange}
      onAddressSubmit={handleAddressSubmit}
      addressSaving={addressSaving}
      onSetDefaultAddress={handleSetDefaultAddress}
      onDeleteAddress={handleDeleteAddress}
      cities={cities}
      notifications={notifications}
      unreadCount={unreadCount}
      notifLoading={notifLoading}
      onMarkNotificationRead={handleMarkNotificationRead}
      onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
      theme={theme}
      onThemeChange={setTheme}
      locale={locale}
      languages={languages}
      onLocaleChange={setLocale}
      onLogout={handleLogout}
      t={t}
      />
    </>
  );
}
