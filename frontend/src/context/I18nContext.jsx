import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import en from '../i18n/en.json';
import fr from '../i18n/fr.json';
import ar from '../i18n/ar.json';

export const LANGUAGES = [
  { code: 'en', shortLabel: 'EN', label: 'English', nativeLabel: 'English', dir: 'ltr' },
  { code: 'fr', shortLabel: 'FR', label: 'French', nativeLabel: 'Français', dir: 'ltr' },
  { code: 'ar', shortLabel: 'AR', label: 'Arabic', nativeLabel: 'العربية', dir: 'rtl' },
];

const DICTIONARIES = { en, fr, ar };
const STORAGE_KEY = 'livremoiplus_lang';
const DEFAULT_LOCALE = 'en';

const I18nContext = createContext(null);

function isSupportedLocale(value) {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(DICTIONARIES, value);
}

function getInitialLocale() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (isSupportedLocale(stored)) {
      return stored;
    }
  } catch {
    // Ignore storage access errors in restricted browsing modes.
  }
  return DEFAULT_LOCALE;
}

function lookupMessage(dictionary, key) {
  if (!dictionary || typeof key !== 'string') return undefined;
  const parts = key.split('.');
  let current = dictionary;
  for (const part of parts) {
    if (current && typeof current === 'object' && Object.prototype.hasOwnProperty.call(current, part)) {
      current = current[part];
    } else {
      return undefined;
    }
  }
  return typeof current === 'string' ? current : undefined;
}

function interpolate(template, vars) {
  if (!vars || typeof vars !== 'object') return template;
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, name) => {
    const value = vars[name];
    return value !== undefined && value !== null ? String(value) : match;
  });
}

export function I18nProvider({ children }) {
  const [locale, setLocaleState] = useState(getInitialLocale);

  const dir = locale === 'ar' ? 'rtl' : 'ltr';
  const isRtl = dir === 'rtl';

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
    try {
      window.localStorage.setItem(STORAGE_KEY, locale);
    } catch {
      // Ignore storage access errors.
    }
  }, [locale, dir]);

  const setLocale = useCallback((nextLocale) => {
    if (isSupportedLocale(nextLocale)) {
      setLocaleState(nextLocale);
    }
  }, []);

  const t = useCallback(
    (key, vars) => {
      const value =
        lookupMessage(DICTIONARIES[locale], key) ??
        lookupMessage(DICTIONARIES[DEFAULT_LOCALE], key) ??
        key;
      return interpolate(value, vars);
    },
    [locale],
  );

  const contextValue = useMemo(
    () => ({
      locale,
      setLocale,
      dir,
      isRtl,
      languages: LANGUAGES,
      t,
    }),
    [locale, setLocale, dir, isRtl, t],
  );

  return <I18nContext.Provider value={contextValue}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  return context;
}
