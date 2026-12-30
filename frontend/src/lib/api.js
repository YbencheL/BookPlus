export const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(message, { status = 0, error = null, fieldErrors = null, timestamp = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.error = error;
    this.fieldErrors = fieldErrors;
    this.timestamp = timestamp;
  }
}

async function request(path, { method = 'GET', body, token, signal } = {}) {
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const headers = { Accept: 'application/json' };
  if (body !== undefined && !isFormData) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') {
      throw err;
    }
    throw new ApiError('Unable to reach the Books & Me server. Please try again in a moment.');
  }

  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const payload = isJson ? await response.json().catch(() => null) : null;

  if (!response.ok) {
    throw new ApiError(
      payload?.message || payload?.error || `Request failed (${response.status})`,
      {
        status: payload?.status ?? response.status,
        error: payload?.error ?? response.statusText,
        fieldErrors: payload?.fieldErrors ?? null,
        timestamp: payload?.timestamp ?? null,
      },
    );
  }

  return payload;
}

function parseContentDispositionFilename(header, fallback) {
  if (!header) return fallback;
  const utf8Match = header.match(/filename\*\s*=\s*UTF-8''([^;]+)/i);
  if (utf8Match && utf8Match[1]) {
    try {
      const decoded = decodeURIComponent(utf8Match[1].trim().replace(/^["']|["']$/g, ''));
      if (decoded) return decoded.replace(/[/\\]/g, '_');
    } catch {
      // Fall through to standard filename match.
    }
  }
  const asciiMatch = header.match(/filename\s*=\s*(?:"([^"]+)"|([^;]+))/i);
  const raw = (asciiMatch?.[1] || asciiMatch?.[2] || '').trim();
  if (raw) {
    return raw.replace(/[/\\]/g, '_');
  }
  return fallback;
}

export function buildBookQueryParams({
  q,
  author,
  languages,
  formats,
  categoryId,
  categorySlug,
  minPrice,
  maxPrice,
  inStockOnly,
  sort = 'newest',
  page = 0,
  size = 30,
} = {}) {
  const params = new URLSearchParams();

  if (q && q.trim()) params.set('q', q.trim());
  if (author && author.trim()) params.set('author', author.trim());

  if (Array.isArray(languages)) {
    languages.filter(Boolean).forEach((lang) => params.append('languages', lang));
  } else if (languages) {
    params.append('languages', languages);
  }

  if (Array.isArray(formats)) {
    formats.filter(Boolean).forEach((fmt) => params.append('formats', fmt));
  } else if (formats) {
    params.append('formats', formats);
  }

  if (categoryId !== undefined && categoryId !== null && String(categoryId).trim() !== '') {
    params.set('categoryId', String(categoryId));
  }
  if (categorySlug && categorySlug.trim()) {
    params.set('categorySlug', categorySlug.trim());
  }
  if (minPrice !== undefined && minPrice !== null && String(minPrice).trim() !== '') {
    params.set('minPrice', String(minPrice).trim());
  }
  if (maxPrice !== undefined && maxPrice !== null && String(maxPrice).trim() !== '') {
    params.set('maxPrice', String(maxPrice).trim());
  }
  if (inStockOnly === true || inStockOnly === 'true') {
    params.set('inStockOnly', 'true');
  }
  if (sort) params.set('sort', sort);
  params.set('page', String(page));
  params.set('size', String(size));

  return params;
}

export function getCategories({ signal } = {}) {
  return request('/categories', { signal });
}

export function getAuthors({ q, limit = 30, signal } = {}) {
  const params = new URLSearchParams();
  if (q && q.trim()) params.set('q', q.trim());
  if (limit !== undefined && limit !== null) {
    params.set('limit', String(limit));
  }
  const queryString = params.toString();
  return request(queryString ? `/authors?${queryString}` : '/authors', { signal });
}

export function searchBooks(filters = {}, { signal } = {}) {
  const params = buildBookQueryParams(filters);
  return request(`/books?${params.toString()}`, { signal });
}

export function getBookById(id, { signal } = {}) {
  return request(`/books/${encodeURIComponent(id)}`, { signal });
}

export function getBookByIsbn(isbn, { signal } = {}) {
  return request(`/books/isbn/${encodeURIComponent(isbn)}`, { signal });
}

export function subscribeStockAlert(bookId, email, { signal } = {}) {
  return request(`/books/${encodeURIComponent(bookId)}/stock-alerts`, {
    method: 'POST',
    body: { email },
    signal,
  });
}

export function registerUser(payload, { signal } = {}) {
  return request('/auth/register', { method: 'POST', body: payload, signal });
}

export function loginUser(payload, { signal } = {}) {
  return request('/auth/login', { method: 'POST', body: payload, signal });
}

export function googleLogin(idToken, { signal } = {}) {
  return request('/auth/google', { method: 'POST', body: { idToken }, signal });
}

export function getCurrentUser(token, { signal } = {}) {
  return request('/auth/me', { token, signal });
}

export function getShippingCities({ signal } = {}) {
  return request('/shipping/cities', { signal });
}

export function getCart(token, { signal } = {}) {
  return request('/cart', { token, signal });
}

export function addToCart(token, { bookId, quantity = 1 }, { signal } = {}) {
  return request('/cart/items', { method: 'POST', body: { bookId, quantity }, token, signal });
}

export function updateCartItem(token, itemId, { quantity }, { signal } = {}) {
  return request(`/cart/items/${encodeURIComponent(itemId)}`, {
    method: 'PUT',
    body: { quantity },
    token,
    signal,
  });
}

export function removeCartItem(token, itemId, { signal } = {}) {
  return request(`/cart/items/${encodeURIComponent(itemId)}`, {
    method: 'DELETE',
    token,
    signal,
  });
}

export function placeOrder(token, payload, { signal } = {}) {
  return request('/orders', { method: 'POST', body: payload, token, signal });
}

export function placeGuestOrder(payload, { signal } = {}) {
  return request('/orders/guest', { method: 'POST', body: payload, signal });
}

export function trackOrderByEmail(orderNumber, email, { signal } = {}) {
  return request(
    `/orders/track/${encodeURIComponent(orderNumber)}?email=${encodeURIComponent(email)}`,
    { signal },
  );
}

export function getNotifications(token, { signal } = {}) {
  return request('/notifications', { token, signal });
}

export function markNotificationRead(token, id, { signal } = {}) {
  return request(`/notifications/${encodeURIComponent(id)}/read`, {
    method: 'PATCH',
    token,
    signal,
  });
}

export function markAllNotificationsRead(token, { signal } = {}) {
  return request('/notifications/read-all', {
    method: 'PATCH',
    token,
    signal,
  });
}

export function getMyOrders(token, { signal } = {}) {
  return request('/orders/my-orders', { token, signal });
}

export function getOrderByNumber(token, orderNumber, { signal } = {}) {
  return request(`/orders/${encodeURIComponent(orderNumber)}`, { token, signal });
}

export function getWishlist(token, { signal } = {}) {
  return request('/wishlist', { token, signal });
}

export function addToWishlist(token, bookId, { signal } = {}) {
  return request(`/wishlist/${encodeURIComponent(bookId)}`, {
    method: 'POST',
    token,
    signal,
  });
}

export function removeFromWishlist(token, bookId, { signal } = {}) {
  return request(`/wishlist/${encodeURIComponent(bookId)}`, {
    method: 'DELETE',
    token,
    signal,
  });
}

export function updateProfile(token, payload, { signal } = {}) {
  return request('/account/profile', { method: 'PUT', body: payload, token, signal });
}

export function getAddresses(token, { signal } = {}) {
  return request('/account/addresses', { token, signal });
}

export function createAddress(token, payload, { signal } = {}) {
  return request('/account/addresses', { method: 'POST', body: payload, token, signal });
}

export function setDefaultAddress(token, id, { signal } = {}) {
  return request(`/account/addresses/${encodeURIComponent(id)}/default`, {
    method: 'PATCH',
    token,
    signal,
  });
}

export function deleteAddress(token, id, { signal } = {}) {
  return request(`/account/addresses/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token,
    signal,
  });
}

export async function exportFavorites(token, format = 'csv', { signal } = {}) {
  const normalizedFormat = String(format || 'csv').toLowerCase() === 'pdf' ? 'pdf' : 'csv';
  const headers = {
    Accept:
      normalizedFormat === 'pdf'
        ? 'application/pdf, application/json;q=0.9, */*;q=0.8'
        : 'text/csv, application/json;q=0.9, */*;q=0.8',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(
      `${API_BASE}/account/favorites/export?format=${encodeURIComponent(normalizedFormat)}`,
      {
        method: 'GET',
        headers,
        signal,
      },
    );
  } catch (err) {
    if (err.name === 'AbortError') {
      throw err;
    }
    throw new ApiError('Unable to reach the Books & Me server. Please try again in a moment.');
  }

  if (!response.ok) {
    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const payload = isJson ? await response.json().catch(() => null) : null;
    throw new ApiError(
      payload?.message || payload?.error || `Request failed (${response.status})`,
      {
        status: payload?.status ?? response.status,
        error: payload?.error ?? response.statusText,
        fieldErrors: payload?.fieldErrors ?? null,
        timestamp: payload?.timestamp ?? null,
      },
    );
  }

  const fallbackFilename = `bookme-favorites.${normalizedFormat}`;
  const filename = parseContentDispositionFilename(
    response.headers.get('content-disposition'),
    fallbackFilename,
  );
  const blob = await response.blob();
  return { blob, filename };
}

export function lookupBookByIsbn(token, isbn, { signal } = {}) {
  return request(`/admin/books/isbn-lookup?isbn=${encodeURIComponent(isbn)}`, {
    token,
    signal,
  });
}

export function importBookByIsbn(token, isbn, payload, { signal } = {}) {
  return request(`/admin/books/import-isbn/${encodeURIComponent(isbn)}`, {
    method: 'POST',
    body: payload,
    token,
    signal,
  });
}

export function createBook(token, payload, { signal } = {}) {
  return request('/admin/books', {
    method: 'POST',
    body: payload,
    token,
    signal,
  });
}

export function updateBook(token, id, payload, { signal } = {}) {
  return request(`/admin/books/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: payload,
    token,
    signal,
  });
}

export function deleteBook(token, id, { signal } = {}) {
  return request(`/admin/books/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token,
    signal,
  });
}

export function uploadBookImage(token, bookId, formData, { signal } = {}) {
  return request(`/admin/books/${encodeURIComponent(bookId)}/images`, {
    method: 'POST',
    body: formData,
    token,
    signal,
  });
}

export function deleteBookImage(token, imageId, { signal } = {}) {
  return request(`/admin/books/images/${encodeURIComponent(imageId)}`, {
    method: 'DELETE',
    token,
    signal,
  });
}

export function getAdminOrders(token, { signal } = {}) {
  return request('/admin/orders', { token, signal });
}

export function updateOrderStatus(token, orderId, status, { signal } = {}) {
  return request(`/admin/orders/${encodeURIComponent(orderId)}/status`, {
    method: 'PATCH',
    body: { status },
    token,
    signal,
  });
}

export function getAdminAnalytics(token, lowStockThreshold = 5, { signal } = {}) {
  return request(
    `/admin/analytics?lowStockThreshold=${encodeURIComponent(lowStockThreshold)}`,
    { token, signal },
  );
}

export function quickUpdateBook(token, id, payload, { signal } = {}) {
  return request(`/admin/books/${encodeURIComponent(id)}/quick-update`, {
    method: 'PATCH',
    body: payload,
    token,
    signal,
  });
}

async function downloadExport(path, format, token, fallbackFilename, { signal } = {}) {
  const normalizedFormat = String(format || 'csv').toLowerCase() === 'pdf' ? 'pdf' : 'csv';
  const headers = {
    Accept:
      normalizedFormat === 'pdf'
        ? 'application/pdf, application/json;q=0.9, */*;q=0.8'
        : 'text/csv, application/json;q=0.9, */*;q=0.8',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${path}?format=${encodeURIComponent(normalizedFormat)}`, {
      method: 'GET',
      headers,
      signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') {
      throw err;
    }
    throw new ApiError('Unable to reach the Books & Me server. Please try again in a moment.');
  }

  if (!response.ok) {
    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const payload = isJson ? await response.json().catch(() => null) : null;
    throw new ApiError(
      payload?.message || payload?.error || `Request failed (${response.status})`,
      {
        status: payload?.status ?? response.status,
        error: payload?.error ?? response.statusText,
        fieldErrors: payload?.fieldErrors ?? null,
        timestamp: payload?.timestamp ?? null,
      },
    );
  }

  const filename = parseContentDispositionFilename(
    response.headers.get('content-disposition'),
    fallbackFilename,
  );
  const blob = await response.blob();
  return { blob, filename };
}

export function getReadingLists(token, { signal } = {}) {
  return request('/reading-lists', { token, signal });
}

export function createReadingList(token, payload, { signal } = {}) {
  return request('/reading-lists', {
    method: 'POST',
    body: payload,
    token,
    signal,
  });
}

export function deleteReadingList(token, listId, { signal } = {}) {
  return request(`/reading-lists/${encodeURIComponent(listId)}`, {
    method: 'DELETE',
    token,
    signal,
  });
}

export function addBookToReadingList(token, listId, bookId, { signal } = {}) {
  return request(
    `/reading-lists/${encodeURIComponent(listId)}/books/${encodeURIComponent(bookId)}`,
    {
      method: 'POST',
      token,
      signal,
    },
  );
}

export function removeBookFromReadingList(token, listId, bookId, { signal } = {}) {
  return request(
    `/reading-lists/${encodeURIComponent(listId)}/books/${encodeURIComponent(bookId)}`,
    {
      method: 'DELETE',
      token,
      signal,
    },
  );
}

export function exportReadingList(token, listId, format = 'pdf', { signal } = {}) {
  const normalizedFormat = String(format || 'pdf').toLowerCase() === 'csv' ? 'csv' : 'pdf';
  return downloadExport(
    `/reading-lists/${encodeURIComponent(listId)}/export`,
    normalizedFormat,
    token,
    `bookme-list-${listId}.${normalizedFormat}`,
    { signal },
  );
}

export function submitBookRequest(payload, token = null, { signal } = {}) {
  return request('/book-requests', {
    method: 'POST',
    body: payload,
    token: token || undefined,
    signal,
  });
}

export function getAdminBookRequests(token, status, { signal } = {}) {
  const query = status && status !== 'ALL' ? `?status=${encodeURIComponent(status)}` : '';
  return request(`/admin/book-requests${query}`, { token, signal });
}

export function updateBookRequestStatus(token, id, status, { signal } = {}) {
  return request(`/admin/book-requests/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: { status },
    token,
    signal,
  });
}
