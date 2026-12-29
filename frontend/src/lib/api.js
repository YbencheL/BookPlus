const API_BASE = '/api/v1';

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
    throw new ApiError('Unable to reach the LivreMoi.ma server. Please try again in a moment.');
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

export function buildBookQueryParams({
  q,
  languages,
  formats,
  categoryId,
  categorySlug,
  minPrice,
  maxPrice,
  inStockOnly,
  sort = 'newest',
  page = 0,
  size = 20,
} = {}) {
  const params = new URLSearchParams();

  if (q && q.trim()) params.set('q', q.trim());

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

export function registerUser(payload, { signal } = {}) {
  return request('/auth/register', { method: 'POST', body: payload, signal });
}

export function loginUser(payload, { signal } = {}) {
  return request('/auth/login', { method: 'POST', body: payload, signal });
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
