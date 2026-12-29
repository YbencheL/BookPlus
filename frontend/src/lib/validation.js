export const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

export function normalizeEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

export function isValidEmail(value) {
  const normalized = normalizeEmail(value);
  if (!normalized || normalized.length > 255) {
    return false;
  }
  return EMAIL_REGEX.test(normalized);
}
