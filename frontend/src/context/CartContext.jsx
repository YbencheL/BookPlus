import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  addToCart as addToCartApi,
  getCart as getCartApi,
  removeCartItem as removeCartItemApi,
  updateCartItem as updateCartItemApi,
} from '../lib/api.js';
import { useAuth } from './AuthContext.jsx';

const GUEST_CART_KEY = 'bookme_guest_cart';

const EMPTY_CART = {
  id: null,
  items: [],
  subtotalMad: 0,
  totalItems: 0,
};

const CartContext = createContext(null);

function readGuestCartItems() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(GUEST_CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeGuestCartItems(items) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota or restricted-mode errors.
  }
}

function clearGuestCartStorage() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(GUEST_CART_KEY);
  } catch {
    // Ignore storage access errors.
  }
}

function buildGuestCart(rawItems) {
  const items = Array.isArray(rawItems)
    ? rawItems
        .filter((item) => item && item.bookId !== undefined && item.bookId !== null)
        .map((item) => {
          const quantity = Math.max(1, Number.parseInt(item.quantity, 10) || 1);
          const unitPriceMad = Number(item.unitPriceMad ?? item.priceMad ?? 0);
          const lineTotalMad = Number((unitPriceMad * quantity).toFixed(2));
          const stock = item.availableStock ?? item.stockQuantity ?? null;
          return {
            ...item,
            id: item.id ?? `guest-${item.bookId}`,
            bookId: item.bookId,
            quantity,
            stockQuantity: stock,
            availableStock: stock,
            unitPriceMad,
            priceMad: unitPriceMad,
            lineTotalMad,
          };
        })
    : [];

  const subtotalMad = Number(
    items.reduce((sum, item) => sum + Number(item.lineTotalMad || 0), 0).toFixed(2),
  );
  const totalItems = items.reduce((sum, item) => sum + Number(item.quantity || 0), 0);

  return {
    id: null,
    items,
    subtotalMad,
    totalItems,
  };
}

function normalizeCart(data) {
  if (!data || typeof data !== 'object') {
    return EMPTY_CART;
  }
  return {
    id: data.id ?? null,
    items: Array.isArray(data.items) ? data.items : [],
    subtotalMad: Number(data.subtotalMad ?? 0),
    totalItems: Number(data.totalItems ?? 0),
  };
}

function createGuestItemFromSnapshot(bookId, quantity, snapshot) {
  const unitPriceMad = Number(snapshot?.priceMad ?? snapshot?.unitPriceMad ?? 0);
  const authors = Array.isArray(snapshot?.authors)
    ? snapshot.authors.map((a) => (typeof a === 'string' ? { name: a } : a))
    : [];

  return {
    id: `guest-${bookId}`,
    bookId,
    title: snapshot?.title || '',
    authors,
    coverImageUrl: snapshot?.coverImageUrl ?? null,
    language: snapshot?.language ?? null,
    format: snapshot?.format ?? null,
    isbn13: snapshot?.isbn13 ?? null,
    stockQuantity:
      snapshot?.stockQuantity !== undefined && snapshot?.stockQuantity !== null
        ? Number(snapshot.stockQuantity)
        : snapshot?.availableStock !== undefined && snapshot?.availableStock !== null
          ? Number(snapshot.availableStock)
          : null,
    availableStock:
      snapshot?.availableStock !== undefined && snapshot?.availableStock !== null
        ? Number(snapshot.availableStock)
        : snapshot?.stockQuantity !== undefined && snapshot?.stockQuantity !== null
          ? Number(snapshot.stockQuantity)
          : null,
    inStock: snapshot?.inStock !== false,
    unitPriceMad,
    priceMad: unitPriceMad,
    quantity,
    lineTotalMad: Number((unitPriceMad * quantity).toFixed(2)),
  };
}

export function CartProvider({ children }) {
  const { token, isAuthenticated } = useAuth();
  const [cart, setCart] = useState(() => buildGuestCart(readGuestCartItems()));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const syncedTokenRef = useRef(null);
  const syncInFlightRef = useRef(null);

  const clearLocalCart = useCallback(() => {
    clearGuestCartStorage();
    setCart(EMPTY_CART);
    setError(null);
    setLoading(false);
  }, []);

  const refreshCart = useCallback(
    async (signal) => {
      if (!isAuthenticated || !token) {
        const guestCart = buildGuestCart(readGuestCartItems());
        if (!signal?.aborted) {
          setCart(guestCart);
          setLoading(false);
          setError(null);
        }
        return guestCart;
      }

      setLoading(true);
      setError(null);
      try {
        const data = await getCartApi(token, { signal });
        const normalized = normalizeCart(data);
        if (!signal?.aborted) {
          setCart(normalized);
        }
        return normalized;
      } catch (err) {
        if (err.name === 'AbortError') return null;
        if (!signal?.aborted) {
          setError(err.message || '');
        }
        return null;
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [isAuthenticated, token],
  );

  useEffect(() => {
    if (!isAuthenticated || !token) {
      syncedTokenRef.current = null;
      setCart(buildGuestCart(readGuestCartItems()));
      setLoading(false);
      setError(null);
      return undefined;
    }

    const controller = new AbortController();

    async function hydrateAndSync() {
      if (syncedTokenRef.current !== token) {
        if (syncInFlightRef.current?.token === token) {
          await syncInFlightRef.current.promise;
        } else {
          const guestItems = readGuestCartItems();
          if (guestItems.length === 0) {
            syncedTokenRef.current = token;
          } else {
            // Do not abort sync calls on StrictMode cleanup; retain failed items for retry.
            const syncPromise = Promise.allSettled(
              guestItems.map((item) =>
                addToCartApi(token, {
                  bookId: item.bookId,
                  quantity: Math.max(1, Number(item.quantity) || 1),
                }),
              ),
            ).then((results) => {
              const failedItems = guestItems.filter(
                (_, idx) => results[idx]?.status === 'rejected',
              );
              if (failedItems.length === 0) {
                clearGuestCartStorage();
              } else {
                writeGuestCartItems(failedItems);
              }
              syncedTokenRef.current = token;
              if (syncInFlightRef.current?.promise === syncPromise) {
                syncInFlightRef.current = null;
              }
            });

            syncInFlightRef.current = { token, promise: syncPromise };
            await syncPromise;
          }
        }
      }

      if (!controller.signal.aborted) {
        await refreshCart(controller.signal);
      }
    }

    hydrateAndSync();
    return () => controller.abort();
  }, [isAuthenticated, token, refreshCart]);

  const addItem = useCallback(
    async (bookOrId, quantity = 1, bookSnapshot = null) => {
      const isObjectArg = typeof bookOrId === 'object' && bookOrId !== null;
      const bookId = isObjectArg ? bookOrId.id ?? bookOrId.bookId : bookOrId;
      const snapshot = isObjectArg ? bookOrId : bookSnapshot;
      const addQty = Math.max(1, Number.parseInt(quantity, 10) || 1);

      if (bookId === undefined || bookId === null) {
        throw new Error('Invalid book identifier');
      }

      if (!isAuthenticated || !token) {
        setError(null);
        const existingItems = readGuestCartItems();
        const existingIndex = existingItems.findIndex(
          (item) => String(item.bookId) === String(bookId),
        );

        let nextItems;
        if (existingIndex >= 0) {
          const current = existingItems[existingIndex];
          const maxStock =
            snapshot?.stockQuantity ?? current.stockQuantity ?? null;
          const desired = (Number(current.quantity) || 1) + addQty;
          const capped =
            maxStock !== null && Number.isFinite(Number(maxStock)) && Number(maxStock) > 0
              ? Math.min(desired, Number(maxStock))
              : desired;
          const merged = {
            ...current,
            ...(snapshot ? createGuestItemFromSnapshot(bookId, capped, snapshot) : {}),
            quantity: capped,
          };
          nextItems = existingItems.map((item, idx) => (idx === existingIndex ? merged : item));
        } else {
          nextItems = [
            ...existingItems,
            createGuestItemFromSnapshot(bookId, addQty, snapshot),
          ];
        }

        const nextCart = buildGuestCart(nextItems);
        writeGuestCartItems(nextCart.items);
        setCart(nextCart);
        return nextCart;
      }

      setError(null);
      const data = await addToCartApi(token, { bookId, quantity: addQty });
      const normalized = normalizeCart(data);
      setCart(normalized);
      return normalized;
    },
    [isAuthenticated, token],
  );

  const updateItemQuantity = useCallback(
    async (itemId, quantity) => {
      const qty = Math.max(1, Number.parseInt(quantity, 10) || 1);

      if (!isAuthenticated || !token) {
        setError(null);
        const nextItems = readGuestCartItems().map((item) => {
          if (String(item.id) !== String(itemId) && String(item.bookId) !== String(itemId)) {
            return item;
          }
          const maxStock = item.stockQuantity;
          const capped =
            maxStock !== null && maxStock !== undefined && Number(maxStock) > 0
              ? Math.min(qty, Number(maxStock))
              : qty;
          return { ...item, quantity: capped };
        });
        const nextCart = buildGuestCart(nextItems);
        writeGuestCartItems(nextCart.items);
        setCart(nextCart);
        return nextCart;
      }

      setError(null);
      const data = await updateCartItemApi(token, itemId, { quantity: qty });
      const normalized = normalizeCart(data);
      setCart(normalized);
      return normalized;
    },
    [isAuthenticated, token],
  );

  const removeItem = useCallback(
    async (itemId) => {
      if (!isAuthenticated || !token) {
        setError(null);
        const nextItems = readGuestCartItems().filter(
          (item) =>
            String(item.id) !== String(itemId) && String(item.bookId) !== String(itemId),
        );
        const nextCart = buildGuestCart(nextItems);
        writeGuestCartItems(nextCart.items);
        setCart(nextCart);
        return nextCart;
      }

      setError(null);
      await removeCartItemApi(token, itemId);
      return refreshCart();
    },
    [isAuthenticated, token, refreshCart],
  );

  const value = useMemo(
    () => ({
      cart,
      items: cart.items,
      subtotalMad: cart.subtotalMad,
      totalItems: cart.totalItems,
      loading,
      error,
      refreshCart,
      addItem,
      updateItemQuantity,
      removeItem,
      clearLocalCart,
    }),
    [
      cart,
      loading,
      error,
      refreshCart,
      addItem,
      updateItemQuantity,
      removeItem,
      clearLocalCart,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
