export const LANGUAGE_OPTIONS = [
  { value: 'FR', label: 'French', nativeLabel: 'Français' },
  { value: 'EN', label: 'English', nativeLabel: 'English' },
  { value: 'AR', label: 'Arabic', nativeLabel: 'العربية' },
  { value: 'MA', label: 'Moroccan', nativeLabel: 'Moroccan Edition' },
];

export const FORMAT_OPTIONS = [
  { value: 'PAPERBACK', label: 'Paperback' },
  { value: 'HARDCOVER', label: 'Hardcover' },
  { value: 'POCKET', label: 'Pocket / Poche' },
];

export const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
];

export const IMAGE_TYPE_LABELS = {
  FRONT: { short: 'Front Cover', caption: 'Front Cover — Real book edition view' },
  BACK: { short: 'Back Cover', caption: 'Back Cover — Synopsis & ISBN barcode' },
  SPINE: { short: 'Spine', caption: 'Spine — Book thickness & binding' },
  INTERIOR: { short: 'Sample Pages', caption: 'Sample Pages — Typography & paper stock' },
  IRL_PHOTO: { short: 'IRL Photo', caption: 'IRL Photo — Real-world scale in hand' },
};

export const STORE_LOCATIONS = [
  {
    city: 'Casablanca',
    address: '6 rue Abderrahmane Kawakib, Quartier Gauthier, Casablanca',
    hours: 'Mon–Sat: 09:30 – 19:30',
  },
  {
    city: 'Rabat',
    address: '3 avenue Atlas, Quartier Agdal, Rabat',
    hours: 'Mon–Sat: 09:30 – 19:30',
  },
];

export const MOROCCO_REGIONS = [
  'Casablanca-Settat',
  'Rabat-Salé-Kénitra',
  'Marrakech-Safi',
  'Souss-Massa',
  'Tanger-Tétouan-Al Hoceïma',
  'Fès-Meknès',
  'Oriental',
  'Béni Mellal-Khénifra',
  'Drâa-Tafilalet',
  'Guelmim-Oued Noun',
  'Laâyoune-Sakia El Hamra',
  'Dakhla-Oued Ed-Dahab',
];

export const DELIVERY_CITIES = [
  { value: 'casablanca', label: 'Casablanca', feeMad: 20, eta: '24h (Next-Day)', note: 'Pay in cash at your door or by card.' },
  { value: 'rabat', label: 'Rabat', feeMad: 25, eta: '24–48h', note: 'Pay in cash at your door or by card.' },
  { value: 'marrakech', label: 'Marrakech', feeMad: 30, eta: '24–48h', note: 'Cash on Delivery (COD) or online card.' },
  { value: 'agadir', label: 'Agadir', feeMad: 35, eta: '48–72h', note: 'Cash on Delivery (COD) via courier.' },
  { value: 'tangier', label: 'Tangier', feeMad: 30, eta: '24–48h', note: 'Cash on Delivery (COD) or online card.' },
  { value: 'fes', label: 'Fès', feeMad: 30, eta: '24–48h', note: 'Cash on Delivery (COD) or online card.' },
];

export function formatMad(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  return `${num.toFixed(2)} MAD`;
}

export function formatLanguageLabel(code) {
  const found = LANGUAGE_OPTIONS.find((item) => item.value === code);
  return found ? found.label : code || '—';
}

export function formatFormatLabel(code) {
  const found = FORMAT_OPTIONS.find((item) => item.value === code);
  return found ? found.label : code || '—';
}

export function formatCompactBadge(format) {
  switch (String(format || '').toUpperCase()) {
    case 'PAPERBACK':
      return 'PB';
    case 'HARDCOVER':
      return 'HC';
    case 'POCKET':
      return 'Pocket';
    default:
      return format || '';
  }
}

export function formatImageType(type) {
  return (
    IMAGE_TYPE_LABELS[type] || {
      short: 'Book Photo',
      caption: 'Book Photo — Edition preview',
    }
  );
}

export function joinAuthors(authors, fallback = 'Unknown Author') {
  if (!Array.isArray(authors) || authors.length === 0) {
    return fallback;
  }
  return authors.map((a) => a.name).filter(Boolean).join(', ') || fallback;
}

export function getBookPath(book) {
  if (book?.id !== undefined && book?.id !== null) {
    return `/books/${book.id}`;
  }
  if (book?.isbn13) {
    return `/isbn/${book.isbn13}`;
  }
  if (book?.isbn10) {
    return `/isbn/${book.isbn10}`;
  }
  return '/catalog';
}

export function displayIsbn(book) {
  return book?.isbn13 || book?.isbn10 || null;
}

export function formatIsbn13(isbn) {
  if (!isbn) return '—';
  const clean = String(isbn).replace(/[^0-9X]/gi, '');
  if (clean.length === 13) {
    return `${clean.slice(0, 3)}-${clean.slice(3, 4)}-${clean.slice(4, 6)}-${clean.slice(6, 12)}-${clean.slice(12)}`;
  }
  return isbn;
}

export function formatIsbn10(isbn) {
  if (!isbn) return '—';
  const clean = String(isbn).replace(/[^0-9X]/gi, '');
  if (clean.length === 10) {
    return `${clean.slice(0, 1)}-${clean.slice(1, 3)}-${clean.slice(3, 9)}-${clean.slice(9)}`;
  }
  return isbn;
}

export function resolveCoverAccent(language) {
  switch (language) {
    case 'FR':
      return { bg: 'bg-[#18181B]', stripe: 'bg-primary', text: 'text-white' };
    case 'EN':
      return { bg: 'bg-[#1E5641]', stripe: 'bg-[#E6F4EE]', text: 'text-white' };
    case 'AR':
      return { bg: 'bg-[#7F1D1D]', stripe: 'bg-[#FEF2F2]', text: 'text-white' };
    case 'MA':
      return { bg: 'bg-[#CC0000]', stripe: 'bg-[#111111]', text: 'text-white' };
    default:
      return { bg: 'bg-on-surface', stripe: 'bg-primary', text: 'text-surface' };
  }
}
