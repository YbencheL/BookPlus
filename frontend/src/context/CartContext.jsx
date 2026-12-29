import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  addToCart as addToCartApi,
  getCart as getCartApi,
  removeCartItem as removeCartItemApi,
  updateCartItem as updateCartItemApi,
} from '../lib/api.js';
import { useAuth } from './AuthContext.jsx';

const EMPTY_CART = {
  id: null,
  items: [],
  subtotalMad: 0,
  totalItems: 0,
};

const CartContext = createContext(null);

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

export function CartProvider({ children }) {
  const { token, isAuthenticated } = useAuth();
  const [cart, setCart] = useState(EMPTY_CART);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const clearLocalCart = useCallback(() => {
    setCart(EMPTY_CART);
    setError(null);
    setLoading(false);
  }, []);

  const refreshCart = useCallback(
    async (signal) => {
      if (!isAuthenticated || !token) {
        clearLocalCart();
        return EMPTY_CART;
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
    [isAuthenticated, token, clearLocalCart],
  );

  useEffect(() => {
    if (!isAuthenticated || !token) {
      clearLocalCart();
      return undefined;
    }

    const controller = new AbortController();
    refreshCart(controller.signal);
    return () => controller.abort();
  }, [isAuthenticated, token, refreshCart, clearLocalCart]);

  const addItem = useCallback(
    async (bookId, quantity = 1) => {
      if (!isAuthenticated || !token) {
        throw new Error('Authentication required');
      }
      setError(null);
      const data = await addToCartApi(token, { bookId, quantity });
      const normalized = normalizeCart(data);
      setCart(normalized);
      return normalized;
    },
    [isAuthenticated, token],
  );

  const updateItemQuantity = useCallback(
    async (itemId, quantity) => {
      if (!isAuthenticated || !token) {
        throw new Error('Authentication required');
      }
      setError(null);
      const data = await updateCartItemApi(token, itemId, { quantity });
      const normalized = normalizeCart(data);
      setCart(normalized);
      return normalized;
    },
    [isAuthenticated, token],
  );

  const removeItem = useCallback(
    async (itemId) => {
      if (!isAuthenticated || !token) {
        throw new Error('Authentication required');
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
