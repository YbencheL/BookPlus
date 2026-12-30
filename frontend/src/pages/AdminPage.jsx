import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import AdminView from '../components/AdminView.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useI18n } from '../context/I18nContext.jsx';
import {
  API_BASE,
  createBook,
  deleteBook,
  deleteBookImage,
  getAdminAnalytics,
  getAdminBookRequests,
  getAdminOrders,
  getBookById,
  getCategories,
  importBookByIsbn,
  lookupBookByIsbn,
  quickUpdateBook,
  searchBooks,
  updateBook,
  updateBookRequestStatus,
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

const VALID_LANGUAGES = ['FR', 'EN', 'AR', 'MA'];

function mapBookToForm(book) {
  const authors = Array.isArray(book?.authors)
    ? book.authors
        .map((a) => (typeof a === 'string' ? a : a?.name))
        .filter(Boolean)
    : [];
  const categoryIds = Array.isArray(book?.categories)
    ? book.categories
        .map((c) => (typeof c === 'object' && c !== null ? c.id : c))
        .filter((id) => id !== undefined && id !== null)
    : [];

  return {
    title: book?.title ?? '',
    authorNames: authors.join(', '),
    isbn13: book?.isbn13 ?? '',
    isbn10: book?.isbn10 ?? '',
    synopsis: book?.synopsis ?? '',
    publisher: book?.publisher ?? '',
    pageCount:
      book?.pageCount !== null && book?.pageCount !== undefined ? String(book.pageCount) : '',
    publicationYear:
      book?.publicationYear !== null && book?.publicationYear !== undefined
        ? String(book.publicationYear)
        : '',
    priceMad: book?.priceMad !== null && book?.priceMad !== undefined ? String(book.priceMad) : '',
    stockQuantity:
      book?.stockQuantity !== null && book?.stockQuantity !== undefined
        ? String(book.stockQuantity)
        : '0',
    language: book?.language || 'FR',
    format: book?.format || 'PAPERBACK',
    coverImageUrl: book?.coverImageUrl ?? '',
    categoryIds,
  };
}

export default function AdminPage() {
  const { user, token, isAuthenticated, loading: authLoading } = useAuth();
  const { t } = useI18n();

  const isAdmin = Boolean(isAuthenticated && user?.role === 'ADMIN');

  const [activeTab, setActiveTabState] = useState('books');
  const [categories, setCategories] = useState([]);
  const [books, setBooks] = useState([]);
  const [booksLoading, setBooksLoading] = useState(false);
  const [booksSearch, setBooksSearch] = useState('');
  const [debouncedBooksSearch, setDebouncedBooksSearch] = useState('');
  const [booksPage, setBooksPage] = useState(0);
  const [booksTotalPages, setBooksTotalPages] = useState(1);
  const [booksTotalElements, setBooksTotalElements] = useState(0);
  const BOOKS_PAGE_SIZE = 15;

  const [importForm, setImportForm] = useState(INITIAL_IMPORT_FORM);
  const [importing, setImporting] = useState(false);

  const [bookForm, setBookForm] = useState(INITIAL_BOOK_FORM);
  const [showBookForm, setShowBookForm] = useState(false);
  const [savingBook, setSavingBook] = useState(false);

  const [isbnLookup, setIsbnLookup] = useState('');
  const [lookingUpIsbn, setLookingUpIsbn] = useState(false);
  const [editingBookId, setEditingBookId] = useState(null);
  const [editingBookDetail, setEditingBookDetail] = useState(null);
  const editFetchSeqRef = useRef(0);

  const [selectedBookId, setSelectedBookId] = useState('');
  const [selectedBookDetail, setSelectedBookDetail] = useState(null);
  const [imageForm, setImageForm] = useState(INITIAL_IMAGE_FORM);
  const [pendingImages, setPendingImages] = useState([]);
  const [uploadingImage, setUploadingImage] = useState(false);

  const pendingImagesRef = useRef([]);
  useEffect(() => {
    pendingImagesRef.current = pendingImages;
  }, [pendingImages]);

  useEffect(() => {
    return () => {
      pendingImagesRef.current.forEach((item) => {
        if (item.previewUrl && typeof URL !== 'undefined' && URL.revokeObjectURL) {
          URL.revokeObjectURL(item.previewUrl);
        }
      });
    };
  }, []);

  const clearPendingImages = useCallback(() => {
    setPendingImages((prev) => {
      prev.forEach((item) => {
        if (item.previewUrl && typeof URL !== 'undefined' && URL.revokeObjectURL) {
          URL.revokeObjectURL(item.previewUrl);
        }
      });
      return [];
    });
  }, []);

  function handleAddPendingImage(file, imageType) {
    if (!file) return;
    const previewUrl =
      typeof URL !== 'undefined' && URL.createObjectURL ? URL.createObjectURL(file) : '';
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      file,
      imageType: imageType || imageForm.imageType || 'FRONT',
      previewUrl,
    };
    setPendingImages((prev) => [...prev, entry]);
    if (error) setError('');
    if (banner) setBanner('');
  }

  function handleRemovePendingImage(id) {
    setPendingImages((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target?.previewUrl && typeof URL !== 'undefined' && URL.revokeObjectURL) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((item) => item.id !== id);
    });
  }

  function handleReplacePendingImage(id, newFile) {
    if (!newFile) return;
    const nextPreviewUrl =
      typeof URL !== 'undefined' && URL.createObjectURL ? URL.createObjectURL(newFile) : '';
    setPendingImages((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        if (item.previewUrl && typeof URL !== 'undefined' && URL.revokeObjectURL) {
          URL.revokeObjectURL(item.previewUrl);
        }
        return { ...item, file: newFile, previewUrl: nextPreviewUrl };
      }),
    );
    if (error) setError('');
    if (banner) setBanner('');
  }

  async function handleReplaceUploadedImage(oldImg, newFile) {
    if (!oldImg?.id || !newFile) return;
    const targetBookId = editingBookId ?? selectedBookId;
    if (!targetBookId) return;
    setBanner('');
    setError('');
    setUploadingImage(true);
    try {
      const fd = new FormData();
      fd.append('file', newFile);
      fd.append('imageType', oldImg.imageType || 'FRONT');
      fd.append('displayOrder', String(oldImg.displayOrder ?? 0));
      await uploadBookImage(token, targetBookId, fd);
      await deleteBookImage(token, targetBookId, oldImg.id);
      setBanner(t('admin.imageUploaded'));
      await Promise.all([refreshBookDetails(targetBookId), loadBooks()]);
    } catch (err) {
      setError(err.message || t('common.somethingWentWrong'));
    } finally {
      setUploadingImage(false);
    }
  }

  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState(null);

  const [bookRequests, setBookRequests] = useState([]);
  const [bookRequestsLoading, setBookRequestsLoading] = useState(false);

  const [analytics, setAnalytics] = useState(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  const [banner, setBanner] = useState('');
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(async (signal) => {
    if (!isAdmin || !token) return;
    setAnalyticsLoading(true);
    try {
      const data = await getAdminAnalytics(token, 5, { signal });
      if (!signal?.aborted) {
        setAnalytics(data ?? null);
      }
    } catch (err) {
      if (err.name === 'AbortError') return;
      if (!signal?.aborted) {
        setAnalytics(null);
      }
    } finally {
      if (!signal?.aborted) {
        setAnalyticsLoading(false);
      }
    }
  }, [isAdmin, token]);

  const loadBooks = useCallback(async (signal) => {
    setBooksLoading(true);
    try {
      const params = { sort: 'newest', page: booksPage, size: BOOKS_PAGE_SIZE };
      if (debouncedBooksSearch.trim()) {
        params.q = debouncedBooksSearch.trim();
      }
      const result = await searchBooks(params, { signal });
      const list = Array.isArray(result?.content) ? result.content : [];
      if (!signal?.aborted) {
        setBooks(list);
        setBooksTotalPages(Math.max(1, Number(result?.totalPages) || 1));
        setBooksTotalElements(Number(result?.totalElements) || list.length);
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
  }, [booksPage, debouncedBooksSearch, t]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedBooksSearch(booksSearch);
    }, 300);
    return () => clearTimeout(timer);
  }, [booksSearch]);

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

  const loadBookRequests = useCallback(async (signal) => {
    if (!isAdmin || !token) return;
    setBookRequestsLoading(true);
    try {
      const data = await getAdminBookRequests(token, undefined, { signal });
      const list = Array.isArray(data)
        ? data
        : Array.isArray(data?.content)
          ? data.content
          : [];
      if (!signal?.aborted) {
        setBookRequests(list);
      }
    } catch (err) {
      if (err.name === 'AbortError') return;
      if (!signal?.aborted) {
        setError(err.message || t('common.somethingWentWrong'));
      }
    } finally {
      if (!signal?.aborted) {
        setBookRequestsLoading(false);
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
    loadAnalytics(controller.signal);
    return () => controller.abort();
  }, [isAdmin, loadBooks, loadAnalytics]);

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

  useEffect(() => {
    if (!isAdmin || activeTab !== 'requests') return undefined;
    const controller = new AbortController();
    loadBookRequests(controller.signal);
    return () => controller.abort();
  }, [isAdmin, activeTab, loadBookRequests]);

  // Live SSE auto-refresh for admin (orders, requests, stock — zero manual reload)
  useEffect(() => {
    if (!isAdmin || !token) return undefined;
    const controller = new AbortController();

    async function connectEvents() {
      try {
        const res = await fetch(`${API_BASE}/admin/events`, {
          headers: { Authorization: `Bearer ${token}`, Accept: 'text/event-stream' },
          signal: controller.signal,
        });
        if (!res.ok || !res.body) return;
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        while (!controller.signal.aborted) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() || '';
          for (const frame of frames) {
            if (frame.includes('event:order_created') || frame.includes('event:order_updated') || frame.includes('event: order_')) {
              loadAnalytics();
              loadOrders();
            } else if (frame.includes('event:request_created') || frame.includes('event: request_')) {
              loadBookRequests();
            } else if (frame.includes('event:stock_updated') || frame.includes('event: stock_')) {
              loadAnalytics();
              loadBooks();
            }
          }
        }
      } catch {
        // Ignore abort/network errors gracefully.
      }
    }

    connectEvents();
    return () => controller.abort();
  }, [isAdmin, token, loadAnalytics, loadOrders, loadBookRequests, loadBooks]);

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

  function resetBookEditor() {
    editFetchSeqRef.current += 1;
    setEditingBookId(null);
    setEditingBookDetail(null);
    setBookForm(INITIAL_BOOK_FORM);
    setIsbnLookup('');
    clearPendingImages();
    setImageForm(INITIAL_IMAGE_FORM);
  }

  function handleToggleBookForm(next) {
    const target = typeof next === 'boolean' ? next : !showBookForm;
    if (!target || !showBookForm) {
      resetBookEditor();
    }
    setShowBookForm(target);
    if (error) setError('');
    if (banner) setBanner('');
  }

  function handleCancelEditBook() {
    resetBookEditor();
    setShowBookForm(false);
    if (error) setError('');
    if (banner) setBanner('');
  }

  function handleIsbnLookupChange(value) {
    setIsbnLookup(value);
    if (error) setError('');
    if (banner) setBanner('');
  }

  async function handleLookupIsbn(eventOrIsbn) {
    if (eventOrIsbn && typeof eventOrIsbn.preventDefault === 'function') {
      eventOrIsbn.preventDefault();
    }
    const rawIsbn = typeof eventOrIsbn === 'string' ? eventOrIsbn : isbnLookup;
    const isbn = String(rawIsbn || '').trim();
    if (!isbn) {
      setError(t('common.somethingWentWrong'));
      return;
    }

    setBanner('');
    setError('');
    setLookingUpIsbn(true);
    try {
      const data = await lookupBookByIsbn(token, isbn);
      if (!data || typeof data !== 'object') {
        throw new Error(t('common.unexpectedError'));
      }
      const cleanDigits = isbn.replace(/[^0-9Xx]/g, '').toUpperCase();
      const authors = Array.isArray(data.authors)
        ? data.authors.map((a) => (typeof a === 'string' ? a : a?.name)).filter(Boolean)
        : Array.isArray(data.authorNames)
          ? data.authorNames.map((a) => String(a || '').trim()).filter(Boolean)
          : typeof data.authors === 'string'
            ? [data.authors.trim()].filter(Boolean)
            : [];
      const upperLang = String(data.language || '').toUpperCase();
      const validLang = VALID_LANGUAGES.includes(upperLang) ? upperLang : '';

      setIsbnLookup(isbn);
      setShowBookForm(true);
      setBookForm((prev) => ({
        ...prev,
        title: data.title || prev.title,
        authorNames: authors.length > 0 ? authors.join(', ') : prev.authorNames,
        isbn13: data.isbn13 || (cleanDigits.length === 13 ? cleanDigits : prev.isbn13),
        isbn10: data.isbn10 || (cleanDigits.length === 10 ? cleanDigits : prev.isbn10),
        synopsis: data.synopsis || prev.synopsis,
        publisher: data.publisher || prev.publisher,
        pageCount:
          data.pageCount !== null && data.pageCount !== undefined && data.pageCount !== ''
            ? String(data.pageCount)
            : prev.pageCount,
        publicationYear:
          data.publicationYear !== null &&
          data.publicationYear !== undefined &&
          data.publicationYear !== ''
            ? String(data.publicationYear)
            : prev.publicationYear,
        language: validLang || prev.language,
        coverImageUrl: data.coverImageUrl || prev.coverImageUrl,
      }));
      setBanner(t('admin.isbnAutofillSuccess'));
    } catch (err) {
      setError(err.message || t('common.somethingWentWrong'));
    } finally {
      setLookingUpIsbn(false);
    }
  }

  async function handleEditBook(bookOrId) {
    const isObj = typeof bookOrId === 'object' && bookOrId !== null;
    const bookId = isObj ? bookOrId.id : bookOrId;
    if (bookId === undefined || bookId === null || bookId === '') {
      return;
    }

    const seq = editFetchSeqRef.current + 1;
    editFetchSeqRef.current = seq;

    setBanner('');
    setError('');
    setActiveTabState('books');
    setShowBookForm(true);
    setEditingBookId(bookId);
    setEditingBookDetail(null);
    setSelectedBookId(String(bookId));
    clearPendingImages();
    setImageForm(INITIAL_IMAGE_FORM);
    if (isObj) {
      setBookForm(mapBookToForm(bookOrId));
      setIsbnLookup(bookOrId.isbn13 || bookOrId.isbn10 || '');
    }

    try {
      const detail = await getBookById(bookId);
      if (editFetchSeqRef.current !== seq) return;
      setEditingBookDetail(detail);
      setSelectedBookDetail(detail);
      setBookForm(mapBookToForm(detail));
      setIsbnLookup(detail?.isbn13 || detail?.isbn10 || '');
    } catch (err) {
      if (editFetchSeqRef.current !== seq) return;
      setError(err.message || t('common.somethingWentWrong'));
    }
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

    const payload = {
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
      ...(editingBookId !== null && editingBookDetail
        ? {
            dimensions: editingBookDetail.dimensions || null,
            weightGrams: editingBookDetail.weightGrams ?? null,
          }
        : {}),
    };

    setBanner('');
    setError('');
    setSavingBook(true);
    try {
      if (editingBookId !== null) {
        const updated = await updateBook(token, editingBookId, payload);
        if (updated) {
          setEditingBookDetail(updated);
          setBookForm(mapBookToForm(updated));
          if (String(selectedBookId) === String(editingBookId)) {
            setSelectedBookDetail(updated);
          }
        }
        setBanner(t('admin.bookUpdated'));
      } else {
        const queued = [...pendingImages];
        const created = await createBook(token, payload);
        if (created?.id !== undefined && created?.id !== null) {
          let finalBook = created;
          if (queued.length > 0) {
            try {
              for (let i = 0; i < queued.length; i += 1) {
                const entry = queued[i];
                const fd = new FormData();
                fd.append('file', entry.file);
                fd.append('imageType', entry.imageType || 'FRONT');
                fd.append('displayOrder', String(i));
                await uploadBookImage(token, created.id, fd);
              }
              finalBook = (await getBookById(created.id)) || created;
            } catch (uploadErr) {
              setError(uploadErr.message || t('common.somethingWentWrong'));
            }
          }
          clearPendingImages();
          setEditingBookId(created.id);
          setEditingBookDetail(finalBook);
          setBookForm(mapBookToForm(finalBook));
          setIsbnLookup(finalBook.isbn13 || finalBook.isbn10 || '');
          setSelectedBookId(String(created.id));
          setSelectedBookDetail(finalBook);
          setImageForm(INITIAL_IMAGE_FORM);
          setShowBookForm(true);
        } else {
          clearPendingImages();
          resetBookEditor();
          setShowBookForm(false);
        }
        setBanner(t('admin.bookSaved'));
      }
      await Promise.all([loadBooks(), loadAnalytics()]);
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
      if (editingBookId !== null && String(editingBookId) === String(bookId)) {
        resetBookEditor();
        setShowBookForm(false);
      }
      setBanner(t('admin.bookDeleted'));
      await Promise.all([loadBooks(), loadAnalytics()]);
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

  const refreshBookDetails = useCallback(async (targetId) => {
    const idsToRefresh = new Set();
    if (targetId !== undefined && targetId !== null && targetId !== '') {
      idsToRefresh.add(String(targetId));
    }
    if (editingBookId !== null && editingBookId !== undefined && editingBookId !== '') {
      idsToRefresh.add(String(editingBookId));
    }
    if (selectedBookId) {
      idsToRefresh.add(String(selectedBookId));
    }

    await Promise.all(
      Array.from(idsToRefresh).map(async (id) => {
        const detail = await getBookById(id);
        if (editingBookId !== null && String(editingBookId) === id) {
          setEditingBookDetail(detail);
        }
        if (String(selectedBookId) === id) {
          setSelectedBookDetail(detail);
        }
      }),
    );
  }, [editingBookId, selectedBookId]);

  async function handleImageUpload(event, targetBookIdOverride) {
    if (event && typeof event.preventDefault === 'function') {
      event.preventDefault();
    }
    const resolvedBookId =
      targetBookIdOverride !== undefined &&
      targetBookIdOverride !== null &&
      targetBookIdOverride !== ''
        ? targetBookIdOverride
        : editingBookId ?? selectedBookId;

    const queued = [...pendingImages];
    if (!resolvedBookId || queued.length === 0) {
      setError(t('common.somethingWentWrong'));
      return;
    }

    const baseOrder = Array.isArray(editingBookDetail?.images)
      ? editingBookDetail.images.length
      : 0;

    setBanner('');
    setError('');
    setUploadingImage(true);
    try {
      for (let i = 0; i < queued.length; i += 1) {
        const entry = queued[i];
        const formData = new FormData();
        formData.append('file', entry.file);
        formData.append('imageType', entry.imageType || 'FRONT');
        formData.append('displayOrder', String(baseOrder + i));
        await uploadBookImage(token, resolvedBookId, formData);
      }
      clearPendingImages();
      setImageForm(INITIAL_IMAGE_FORM);
      setBanner(t('admin.imageUploaded'));
      await Promise.all([refreshBookDetails(resolvedBookId), loadBooks()]);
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
      await Promise.all([refreshBookDetails(), loadBooks()]);
    } catch (err) {
      setError(err.message || t('common.somethingWentWrong'));
    }
  }

  async function handleQuickRestock(bookId, stockQuantity, priceMad) {
    if (!token || bookId === undefined || bookId === null) return;
    const payload = {};
    if (stockQuantity !== undefined && stockQuantity !== null && stockQuantity !== '') {
      const parsedStock = Number.parseInt(stockQuantity, 10);
      if (Number.isFinite(parsedStock) && parsedStock >= 0) {
        payload.stockQuantity = parsedStock;
      }
    }
    if (priceMad !== undefined && priceMad !== null && priceMad !== '') {
      const parsedPrice = Number(priceMad);
      if (Number.isFinite(parsedPrice) && parsedPrice >= 0) {
        payload.priceMad = parsedPrice;
      }
    }

    setBanner('');
    setError('');
    try {
      await quickUpdateBook(token, bookId, payload);
      setBanner(t('admin.analytics.restocked'));
      await Promise.all([loadBooks(), loadAnalytics()]);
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

  async function handleUpdateRequestStatus(id, status) {
    if (!token || id === undefined || id === null || !status) return;
    setBanner('');
    setError('');
    try {
      const updated = await updateBookRequestStatus(token, id, status);
      setBookRequests((prev) =>
        prev.map((req) => (String(req.id) === String(id) ? updated || { ...req, status } : req)),
      );
      setBanner(t('admin.statusUpdated'));
    } catch (err) {
      setError(err.message || t('common.somethingWentWrong'));
    }
  }

  function handleQuickImportFromRequest(req) {
    const isbn = String(req?.isbn || '').trim();
    const upperLang = String(req?.language || '').toUpperCase();
    const validLang = ['FR', 'EN', 'AR', 'MA'].includes(upperLang) ? upperLang : '';
    setImportForm((prev) => ({
      ...prev,
      isbn,
      ...(validLang ? { language: validLang } : {}),
    }));
    setIsbnLookup(isbn);
    setBanner('');
    setError('');
    setActiveTabState('books');
  }

  return (
    <AdminView
      isAdmin={isAdmin}
      activeTab={activeTab}
      onTabChange={handleTabChange}
      categories={categories}
      books={books}
      booksLoading={booksLoading}
      booksSearch={booksSearch}
      onBooksSearchChange={(val) => {
        setBooksSearch(val);
        setBooksPage(0);
      }}
      booksPage={booksPage + 1}
      booksTotalPages={booksTotalPages}
      booksTotalElements={booksTotalElements}
      onBooksPageChange={(nextPageOneBased) => setBooksPage(Math.max(0, nextPageOneBased - 1))}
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
      isbnLookup={isbnLookup}
      onIsbnLookupChange={handleIsbnLookupChange}
      onIsbnLookup={handleLookupIsbn}
      lookingUpIsbn={lookingUpIsbn}
      editingBookId={editingBookId}
      editingBookDetail={editingBookDetail}
      onEditBook={handleEditBook}
      onCancelEditBook={handleCancelEditBook}
      selectedBookId={selectedBookId}
      onSelectBook={handleSelectBook}
      selectedBookDetail={selectedBookDetail}
      imageForm={imageForm}
      onImageFieldChange={handleImageFieldChange}
      pendingImages={pendingImages}
      onAddPendingImage={handleAddPendingImage}
      onRemovePendingImage={handleRemovePendingImage}
      onReplacePendingImage={handleReplacePendingImage}
      onReplaceUploadedImage={handleReplaceUploadedImage}
      onImageUpload={handleImageUpload}
      uploadingImage={uploadingImage}
      onDeleteImage={handleDeleteImage}
      orders={orders}
      ordersLoading={ordersLoading}
      updatingOrderId={updatingOrderId}
      onOrderStatusChange={handleOrderStatusChange}
      bookRequests={bookRequests}
      bookRequestsLoading={bookRequestsLoading}
      onUpdateRequestStatus={handleUpdateRequestStatus}
      onImportFromRequest={handleQuickImportFromRequest}
      analytics={analytics}
      analyticsLoading={analyticsLoading}
      onQuickRestock={handleQuickRestock}
      banner={banner}
      error={error}
      t={t}
    />
  );
}
