import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import AuthView from '../components/AuthView.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useI18n } from '../context/I18nContext.jsx';
import { isValidEmail, normalizeEmail } from '../lib/validation.js';

const GOOGLE_GSI_SRC = 'https://accounts.google.com/gsi/client';
let gsiScriptPromise = null;
let initializedGoogleClientId = null;
let activeGoogleCredentialHandler = null;

function loadGoogleIdentityScript() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('Google Identity Services requires a browser environment.'));
  }
  if (window.google?.accounts?.id) {
    return Promise.resolve(window.google);
  }
  if (gsiScriptPromise) {
    return gsiScriptPromise;
  }

  gsiScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${GOOGLE_GSI_SRC}"]`);
    if (existing) {
      if (window.google?.accounts?.id) {
        resolve(window.google);
        return;
      }
      existing.addEventListener('load', () => resolve(window.google), { once: true });
      existing.addEventListener(
        'error',
        () => {
          gsiScriptPromise = null;
          reject(new Error('Failed to load Google Identity Services.'));
        },
        { once: true },
      );
      return;
    }

    const script = document.createElement('script');
    script.src = GOOGLE_GSI_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(window.google);
    script.onerror = () => {
      gsiScriptPromise = null;
      reject(new Error('Failed to load Google Identity Services.'));
    };
    document.head.appendChild(script);
  });

  return gsiScriptPromise;
}

function createInitialForm(locale) {
  const preferredLanguage = ['EN', 'FR', 'AR'].includes(locale?.toUpperCase())
    ? locale.toUpperCase()
    : 'EN';

  return {
    fullName: '',
    email: '',
    password: '',
    phone: '',
    city: '',
    preferredLanguage,
  };
}

function getRedirectTarget(from) {
  if (
    typeof from === 'string' &&
    from.startsWith('/') &&
    !from.startsWith('//') &&
    !from.startsWith('/\\')
  ) {
    return from;
  }
  if (from && typeof from === 'object' && typeof from.pathname === 'string') {
    const path = `${from.pathname}${from.search || ''}${from.hash || ''}`;
    if (path.startsWith('/') && !path.startsWith('//') && !path.startsWith('/\\')) {
      return path;
    }
  }
  return '/';
}

function validateForm(mode, form, t) {
  const errors = {};
  const email = normalizeEmail(form.email);
  const password = form.password;

  if (!email) {
    errors.email = t('auth.errors.emailRequired');
  } else if (email.length > 255) {
    errors.email = t('auth.errors.emailMax');
  } else if (!isValidEmail(email)) {
    errors.email = t('auth.invalidEmail');
  }

  if (!password) {
    errors.password = t('auth.errors.passwordRequired');
  } else if (mode === 'register') {
    if (password.length < 8) {
      errors.password = t('auth.errors.passwordMin');
    } else if (password.length > 72) {
      errors.password = t('auth.errors.passwordMax');
    }
  }

  if (mode === 'register') {
    const fullName = form.fullName.trim();
    if (!fullName) {
      errors.fullName = t('auth.errors.fullNameRequired');
    } else if (fullName.length > 150) {
      errors.fullName = t('auth.errors.fullNameMax');
    }

    if (form.phone.trim().length > 30) {
      errors.phone = t('auth.errors.phoneMax');
    }
    if (form.city.trim().length > 100) {
      errors.city = t('auth.errors.cityMax');
    }
  }

  return errors;
}

function mapBackendFieldErrors(fieldErrors, t) {
  if (!fieldErrors || typeof fieldErrors !== 'object') {
    return {};
  }

  const mapped = {};
  const knownMessages = {
    fullName: (msg) =>
      /required/i.test(msg) ? t('auth.errors.fullNameRequired') : t('auth.errors.fullNameMax'),
    email: (msg) => {
      if (/required/i.test(msg)) return t('auth.errors.emailRequired');
      if (/exceed/i.test(msg)) return t('auth.errors.emailMax');
      return t('auth.invalidEmail');
    },
    password: (msg) => {
      if (/required/i.test(msg)) return t('auth.errors.passwordRequired');
      if (/72/.test(msg)) return t('auth.errors.passwordMax');
      return t('auth.errors.passwordMin');
    },
    phone: () => t('auth.errors.phoneMax'),
    city: () => t('auth.errors.cityMax'),
  };

  for (const [field, message] of Object.entries(fieldErrors)) {
    const text = String(message || '');
    mapped[field] = knownMessages[field] ? knownMessages[field](text) : text;
  }

  return mapped;
}

export default function AuthPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isAuthenticated, loading: authLoading, login, register, loginWithGoogle } = useAuth();
  const { locale, t } = useI18n();

  const googleClientId = String(import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();
  const googleEnabled = Boolean(googleClientId);
  const googleButtonRef = useRef(null);

  const mode = searchParams.get('tab') === 'register' ? 'register' : 'login';
  const redirectTarget = getRedirectTarget(location.state?.from);

  const [form, setForm] = useState(() => createInitialForm(locale));
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const handleGoogleCredential = useCallback(
    async (response) => {
      const idToken = response?.credential;
      if (!idToken) {
        setError(t('auth.googleError'));
        return;
      }

      setError('');
      setFieldErrors({});
      setGoogleLoading(true);
      try {
        await loginWithGoogle(idToken);
        navigate(redirectTarget, { replace: true });
      } catch (err) {
        if (err.status === 0) {
          setError(t('auth.errors.networkError'));
        } else {
          setError(err.message || t('auth.googleError'));
        }
      } finally {
        setGoogleLoading(false);
      }
    },
    [loginWithGoogle, navigate, redirectTarget, t],
  );

  useEffect(() => {
    activeGoogleCredentialHandler = handleGoogleCredential;
    return () => {
      if (activeGoogleCredentialHandler === handleGoogleCredential) {
        activeGoogleCredentialHandler = null;
      }
    };
  }, [handleGoogleCredential]);

  useEffect(() => {
    if (!googleEnabled || authLoading || isAuthenticated) {
      return undefined;
    }

    let cancelled = false;
    loadGoogleIdentityScript()
      .then((google) => {
        if (cancelled || !google?.accounts?.id) return;
        const container = googleButtonRef.current;
        if (!container) return;

        if (initializedGoogleClientId !== googleClientId) {
          google.accounts.id.initialize({
            client_id: googleClientId,
            callback: (res) => activeGoogleCredentialHandler?.(res),
          });
          initializedGoogleClientId = googleClientId;
        }

        container.innerHTML = '';
        google.accounts.id.renderButton(container, {
          theme: 'outline',
          size: 'large',
          width: Math.min(Math.max(container.offsetWidth || 360, 220), 400),
          text: mode === 'register' ? 'signup_with' : 'signin_with',
        });
      })
      .catch(() => {
        if (!cancelled) {
          setError((prev) => prev || t('auth.googleError'));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [googleEnabled, googleClientId, authLoading, isAuthenticated, mode, t]);

  if (!authLoading && isAuthenticated && !submitting && !googleLoading) {
    return <Navigate to={redirectTarget} replace />;
  }

  function handleModeChange(nextMode) {
    const targetMode = nextMode === 'register' ? 'register' : 'login';
    setError('');
    setFieldErrors({});
    const nextParams = new URLSearchParams(searchParams);
    if (targetMode === 'register') {
      nextParams.set('tab', 'register');
    } else {
      nextParams.delete('tab');
    }
    setSearchParams(nextParams, { replace: true, state: location.state });
  }

  function handleFieldChange(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (error) {
      setError('');
    }
  }

  async function handleSubmit(event) {
    if (event && typeof event.preventDefault === 'function') {
      event.preventDefault();
    }

    setError('');
    const validationErrors = validateForm(mode, form, t);
    setFieldErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      const normalizedEmail = normalizeEmail(form.email);
      if (mode === 'register') {
        await register({
          fullName: form.fullName.trim(),
          email: normalizedEmail,
          password: form.password,
          phone: form.phone.trim() || null,
          city: form.city.trim() || null,
          preferredLanguage: form.preferredLanguage || null,
        });
      } else {
        await login({
          email: normalizedEmail,
          password: form.password,
        });
      }

      setForm((prev) => ({ ...prev, password: '' }));
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      const mappedFields = mapBackendFieldErrors(err.fieldErrors, t);
      if (Object.keys(mappedFields).length > 0) {
        setFieldErrors(mappedFields);
      }

      if (err.status === 0) {
        setError(t('auth.errors.networkError'));
      } else if (err.status === 401) {
        setError(t('auth.errors.invalidCredentials'));
      } else if (err.status === 409) {
        setError(t('auth.errors.emailTaken'));
      } else if (Object.keys(mappedFields).length === 0) {
        setError(err.message || t('auth.errors.genericError'));
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthView
      mode={mode}
      onModeChange={handleModeChange}
      form={form}
      onFieldChange={handleFieldChange}
      onSubmit={handleSubmit}
      submitting={submitting}
      error={error}
      fieldErrors={fieldErrors}
      googleEnabled={googleEnabled}
      googleButtonRef={googleButtonRef}
      googleLoading={googleLoading}
      t={t}
    />
  );
}
