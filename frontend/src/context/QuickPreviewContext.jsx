import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useLocation } from 'react-router-dom';
import QuickPreviewModal from '../components/QuickPreviewModal.jsx';
import { useCart } from './CartContext.jsx';
import { useI18n } from './I18nContext.jsx';
import { useToast } from './ToastContext.jsx';

const QuickPreviewContext = createContext(null);

export function QuickPreviewProvider({ children }) {
  const { addItem } = useCart();
  const { showToast } = useToast();
  const { t } = useI18n();
  const location = useLocation();
  const [previewBook, setPreviewBook] = useState(null);

  const openQuickPreview = useCallback((book) => {
    if (!book || typeof book !== 'object') return;
    setPreviewBook(book);
  }, []);

  const closeQuickPreview = useCallback(() => {
    setPreviewBook(null);
  }, []);

  useEffect(() => {
    setPreviewBook(null);
  }, [location.pathname, location.search]);

  const handleAddToCart = useCallback(
    async (book) => {
      if (!book || !book.inStock || book.id === undefined || book.id === null) {
        return false;
      }
      try {
        await addItem(book.id, 1, book);
        showToast({
          message: t('toast.addedToCart'),
          variant: 'success',
          actionLabel: t('toast.viewBasket'),
          actionTo: '/cart',
        });
        return true;
      } catch (err) {
        showToast({
          message: err.message || t('cart.updateError'),
          variant: 'error',
        });
        return false;
      }
    },
    [addItem, showToast, t],
  );

  const value = useMemo(
    () => ({
      previewBook,
      openQuickPreview,
      closeQuickPreview,
    }),
    [previewBook, openQuickPreview, closeQuickPreview],
  );

  return (
    <QuickPreviewContext.Provider value={value}>
      {children}
      {previewBook ? (
        <QuickPreviewModal
          book={previewBook}
          onClose={closeQuickPreview}
          onAddToCart={handleAddToCart}
          t={t}
        />
      ) : null}
    </QuickPreviewContext.Provider>
  );
}

export function useQuickPreview() {
  const context = useContext(QuickPreviewContext);
  if (!context) {
    throw new Error('useQuickPreview must be used within a QuickPreviewProvider');
  }
  return context;
}
