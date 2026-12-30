const LEGACY_STORAGE_KEY = 'bookme_recent';
const STORAGE_KEY_PREFIX = 'bookme_recent_';
const MAX_ITEMS = 8;

function resolveStorageKey(userId) {
  if (userId !== undefined && userId !== null && String(userId).trim() !== '') {
    return `${STORAGE_KEY_PREFIX}user_${String(userId).trim()}`;
  }
  return `${STORAGE_KEY_PREFIX}guest`;
}

function clearLegacyKey() {
  try {
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}

function compactBook(book) {
  return {
    id: book.id,
    title: book.title ?? '',
    authors: Array.isArray(book.authors) ? book.authors : [],
    language: book.language ?? null,
    format: book.format ?? null,
    priceMad: book.priceMad ?? 0,
    stockQuantity: book.stockQuantity ?? null,
    inStock: Boolean(book.inStock),
    coverImageUrl: book.coverImageUrl ?? null,
    isbn13: book.isbn13 ?? null,
    isbn10: book.isbn10 ?? null,
  };
}

export function getRecentlyViewed(userId = null) {
  if (typeof window === 'undefined') return [];
  clearLegacyKey();
  try {
    const raw = window.localStorage.getItem(resolveStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && item.id !== undefined && item.id !== null)
      .slice(0, MAX_ITEMS);
  } catch {
    return [];
  }
}

export function recordRecentlyViewed(book, userId = null) {
  if (typeof window === 'undefined' || !book || book.id === undefined || book.id === null) {
    return getRecentlyViewed(userId);
  }
  clearLegacyKey();
  const key = resolveStorageKey(userId);
  const entry = compactBook(book);
  const existing = getRecentlyViewed(userId);
  const next = [
    entry,
    ...existing.filter((item) => String(item.id) !== String(entry.id)),
  ].slice(0, MAX_ITEMS);

  try {
    window.localStorage.setItem(key, JSON.stringify(next));
  } catch {
    // Ignore storage quota or restricted-mode errors.
  }
  return next;
}

export function clearRecentlyViewed(userId = null) {
  if (typeof window === 'undefined') return [];
  clearLegacyKey();
  try {
    window.localStorage.removeItem(resolveStorageKey(userId));
  } catch {
    // Ignore storage errors.
  }
  return [];
}
