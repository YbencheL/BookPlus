import { useCallback, useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import AdminView from '../components/AdminView.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useI18n } from '../context/I18nContext.jsx';
import {
  createBook,
  deleteBook,
  deleteBookImage,
  getAdminOrders,
  getBookById,
  getCategories,
  importBookByIsbn,
  searchBooks,
  updateOrderStatus,
  uploadBookImage,
} from '../lib/api.js';

const INITIAL_IMPORT_FORM = {
  isbn: '',
  priceMad: '',
  stockQuantity: '10',
  language: 'FR',
  format: 'PAPERBACK',
};

const INITIAL_BOOK_FORM = {
  title: '',
  authorNames: '',
  isbn13: '',
  isbn10: '',
  synopsis: '',
  publisher: '',
  pageCount: '',
  publicationYear: '',
  priceMad: '',
  stockQuantity: '10',
  language: 'FR',
  format: 'PAPERBACK',
  coverImageUrl: '',
  categoryIds: [],
};

const INITIAL_IMAGE_FORM = {
  file: null,
  imageType: 'FRONT',
  displayOrder: '0',
};

export default function AdminPage() {
  const { user, token, isAuthenticated, loading: authLoading } = useAuth();
  const { t } = useI18n();

  const isAdmin = Boolean(isAuthenticated && user?.role === 'ADMIN');

  const [activeTab, setActiveTabState] = useState('books');
  const [categories, setCategories] = useState([]);
  const [books, setBooks] = useState([]);
  const [booksLoading, setBooksLoading] = useState(false);

  const [importForm, setImportForm] = useState(INITIAL_IMPORT_FORM);
  const [importing, setImporting] = useState(false);

  const [bookForm, setBookForm] = useState(INITIAL_BOOK_FORM);
  const [showBookForm, setShowBookForm] = useState(false);
  const [savingBook, setSavingBook] = useState(false);

  const [selectedBookId, setSelectedBookId] = useState('');
  const [selectedBookDetail, setSelectedBookDetail] = useState(null);
  const [imageForm, setImageForm] = useState(INITIAL_IMAGE_FORM);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState(null);

  const [banner, setBanner] = useState('');
  const [error, setError] = useState('');

  const loadBooks = useCallback(async (signal) => {
    setBooksLoading(true);
    try {
      const result = await searchBooks({ sort: 'newest', page: 0, size: 50 }, { signal });
      const list = Array.isArray(result?.content) ? result.content : [];
      if (!signal?.aborted) {
        setBooks(list);
        setSelectedBookId((prev) =>
          prev && list.some((b) => String(b.id) === String(prev))
            ? prev
            : list[0]?.id !== undefined
              ? String(list[0].id)
              : '',
        );
      }
    } catch (err) {
      if (err.name === 'AbortError') return;
      if (!signal?.aborted) {
        setError(err.message || t('common.somethingWentWrong'));
      }
    } finally {
      if (!signal?.aborted) {
        setBooksLoading(false);
      }
    }
  }, [t]);

  const loadSelectedBookDetail = useCallback(async (bookId, signal) => {
    if (!bookId) {
      setSelectedBookDetail(null);
      return;
    }
    try {
      const detail = await getBookById(bookId, { signal });
      if (!signal?.aborted) {
        setSelectedBookDetail(detail);
      }
    } catch (err) {
      if (err.name === 'AbortError') return;
      if (!signal?.aborted) {
        setSelectedBookDetail(null);
        setError(err.message || t('common.somethingWentWrong'));
      }
    }
  }, [t]);

  const loadOrders = useCallback(async (signal) => {
    if (!isAdmin || !token) return;
    setOrdersLoading(true);
    try {
      const list = await getAdminOrders(token, { signal });
      if (!signal?.aborted) {
        setOrders(Array.isArray(list) ? list : []);
      }
    } catch (err) {
      if (err.name === 'AbortError') return;
      if (!signal?.aborted) {
        setError(err.message || t('common.somethingWentWrong'));
      }
    } finally {
      if (!signal?.aborted) {
        setOrdersLoading(false);
      }
    }
  }, [isAdmin, token, t]);

  useEffect(() => {
    if (!isAdmin) return undefined;
    const controller = new AbortController();
    getCategories({ signal: controller.signal })
      .then((list) => {
        if (!controller.signal.aborted) {
          setCategories(Array.isArray(list) ? list : []);
        }
      })
      .catch(() => {});
    loadBooks(controller.signal);
    return () => controller.abort();
  }, [isAdmin, loadBooks]);

  useEffect(() => {
    if (!isAdmin || activeTab !== 'images' || !selectedBookId) {
      return undefined;
    }
    const controller = new AbortController();
    loadSelectedBookDetail(selectedBookId, controller.signal);
    return () => controller.abort();
  }, [isAdmin, activeTab, selectedBookId, loadSelectedBookDetail]);

  useEffect(() => {
    if (!isAdmin || activeTab !== 'orders') return undefined;
    const controller = new AbortController();
    loadOrders(controller.signal);
    return () => controller.abort();
  }, [isAdmin, activeTab, loadOrders]);

  if (!authLoading && !isAuthenticated) {
    return <Navigate to="/auth" state={{ from: '/admin' }} replace />;
  }

  function handleTabChange(nextTab) {
    setBanner('');
    setError('');
    setActiveTabState(nextTab);
  }

  function handleImportFieldChange(field, value) {
    setImportForm((prev) => ({ ...prev, [field]: value }));
    if (error) setError('');
    if (banner) setBanner('');
  }

  async function handleImportSubmit(event) {
    if (event && typeof event.preventDefault === 'function') {
      event.preventDefault();
    }
    const isbn = importForm.isbn.trim();
    const priceMad = Number(importForm.priceMad);
    const stockQuantity = Number.parseInt(importForm.stockQuantity, 10);

    if (!isbn || !Number.isFinite(priceMad) || priceMad < 0 || !Number.isFinite(stockQuantity) || stockQuantity < 0) {
      setError(t('common.somethingWentWrong'));
      return;
    }

    setBanner('');
    setError('');
    setImporting(true);
    try {
      await importBookByIsbn(token, isbn, {
        priceMad,
        stockQuantity,
        language: importForm.language,
        format: importForm.format,
      });
      setImportForm(INITIAL_IMPORT_FORM);
      setBanner(t('admin.importSuccess'));
      await loadBooks();
    } catch (err) {
      setError(err.message || t('common.somethingWentWrong'));
    } finally {
      setImporting(false);
    }
  }

  function handleToggleBookForm(next) {
    setShowBookForm((prev) => (typeof next === 'boolean' ? next : !prev));
    if (error) setError('');
  }

  function handleBookFieldChange(field, value) {
    setBookForm((prev) => ({ ...prev, [field]: value }));
    if (error) setError('');
    if (banner) setBanner('');
  }

  async function handleBookSubmit(event) {
    if (event && typeof event.preventDefault === 'function') {
      event.preventDefault();
    }

    const title = bookForm.title.trim();
    const priceMad = Number(bookForm.priceMad);
    const stockQuantity = Number.parseInt(bookForm.stockQuantity, 10);

    if (!title || !Number.isFinite(priceMad) || priceMad < 0 || !Number.isFinite(stockQuantity) || stockQuantity < 0) {
      setError(t('common.somethingWentWrong'));
      return;
    }

    const authorNames = Array.isArray(bookForm.authorNames)
      ? bookForm.authorNames.map((s) => String(s || '').trim()).filter(Boolean)
      : String(bookForm.authorNames || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

    const categoryIds = Array.isArray(bookForm.categoryIds)
      ? bookForm.categoryIds.map((id) => Number(id)).filter((id) => Number.isFinite(id))
      : [];

    const pageCountVal = String(bookForm.pageCount || '').trim();
    const pubYearVal = String(bookForm.publicationYear || '').trim();

    setBanner('');
    setError('');
    setSavingBook(true);
    try {
      await createBook(token, {
        title,
        isbn13: bookForm.isbn13.trim() || null,
        isbn10: bookForm.isbn10.trim() || null,
        synopsis: bookForm.synopsis.trim() || null,
        publisher: bookForm.publisher.trim() || null,
        pageCount: pageCountVal ? Number.parseInt(pageCountVal, 10) : null,
        publicationYear: pubYearVal ? Number.parseInt(pubYearVal, 10) : null,
        priceMad,
        stockQuantity,
        language: bookForm.language,
        format: bookForm.format,
        coverImageUrl: bookForm.coverImageUrl.trim() || null,
        authorNames,
        categoryIds,
      });
      setBookForm(INITIAL_BOOK_FORM);
      setShowBookForm(false);
      setBanner(t('admin.bookSaved'));
      await loadBooks();
    } catch (err) {
      setError(err.message || t('common.somethingWentWrong'));
    } finally {
      setSavingBook(false);
    }
  }

  async function handleDeleteBook(bookId) {
    if (!window.confirm(t('admin.deleteBookConfirm'))) {
      return;
    }
    setBanner('');
    setError('');
    try {
      await deleteBook(token, bookId);
      if (String(selectedBookId) === String(bookId)) {
        setSelectedBookId('');
        setSelectedBookDetail(null);
      }
      setBanner(t('admin.bookDeleted'));
      await loadBooks();
    } catch (err) {
      setError(err.message || t('common.somethingWentWrong'));
    }
  }

  function handleSelectBook(nextId) {
    setSelectedBookId(nextId ? String(nextId) : '');
    setError('');
    setBanner('');
  }

  function handleImageFieldChange(field, value) {
    setImageForm((prev) => ({ ...prev, [field]: value }));
    if (error) setError('');
    if (banner) setBanner('');
  }

  async function handleImageUpload(event) {
    if (event && typeof event.preventDefault === 'function') {
      event.preventDefault();
    }
    if (!selectedBookId || !imageForm.file) {
      setError(t('common.somethingWentWrong'));
      return;
    }

    const formData = new FormData();
    formData.append('file', imageForm.file);
    formData.append('imageType', imageForm.imageType || 'FRONT');
    formData.append('displayOrder', String(Number.parseInt(imageForm.displayOrder, 10) || 0));

    setBanner('');
    setError('');
    setUploadingImage(true);
    try {
      await uploadBookImage(token, selectedBookId, formData);
      setImageForm(INITIAL_IMAGE_FORM);
      setBanner(t('admin.imageUploaded'));
      await Promise.all([loadSelectedBookDetail(selectedBookId), loadBooks()]);
    } catch (err) {
      setError(err.message || t('common.somethingWentWrong'));
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleDeleteImage(imageId) {
    setBanner('');
    setError('');
    try {
      await deleteBookImage(token, imageId);
      if (selectedBookId) {
        await Promise.all([loadSelectedBookDetail(selectedBookId), loadBooks()]);
      }
    } catch (err) {
      setError(err.message || t('common.somethingWentWrong'));
    }
  }

  async function handleOrderStatusChange(orderId, status) {
    setBanner('');
    setError('');
    setUpdatingOrderId(orderId);
    try {
      const updated = await updateOrderStatus(token, orderId, status);
      setOrders((prev) =>
        prev.map((order) => (order.id === orderId ? updated || { ...order, status } : order)),
      );
      setBanner(t('admin.statusUpdated'));
    } catch (err) {
      setError(err.message || t('common.somethingWentWrong'));
    } finally {
      setUpdatingOrderId(null);
    }
  }

  return (
    <AdminView
      isAdmin={isAdmin}
      activeTab={activeTab}
      onTabChange={handleTabChange}
      categories={categories}
      books={books}
      booksLoading={booksLoading}
      importForm={importForm}
      onImportFieldChange={handleImportFieldChange}
      onImportSubmit={handleImportSubmit}
      importing={importing}
      bookForm={bookForm}
      showBookForm={showBookForm}
      onToggleBookForm={handleToggleBookForm}
      onBookFieldChange={handleBookFieldChange}
      onBookSubmit={handleBookSubmit}
      savingBook={savingBook}
      onDeleteBook={handleDeleteBook}
      selectedBookId={selectedBookId}
      onSelectBook={handleSelectBook}
      selectedBookDetail={selectedBookDetail}
      imageForm={imageForm}
      onImageFieldChange={handleImageFieldChange}
      onImageUpload={handleImageUpload}
      uploadingImage={uploadingImage}
      onDeleteImage={handleDeleteImage}
      orders={orders}
      ordersLoading={ordersLoading}
      updatingOrderId={updatingOrderId}
      onOrderStatusChange={handleOrderStatusChange}
      banner={banner}
      error={error}
      t={t}
    />
  );
}
