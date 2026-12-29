import { useState } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import AuthView from '../components/AuthView.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useI18n } from '../context/I18nContext.jsx';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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
  const email = form.email.trim();
  const password = form.password;

  if (!email) {
    errors.email = t('auth.errors.emailRequired');
  } else if (email.length > 255) {
    errors.email = t('auth.errors.emailMax');
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = t('auth.errors.emailInvalid');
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
      return t('auth.errors.emailInvalid');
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
  const { isAuthenticated, loading: authLoading, login, register } = useAuth();
  const { locale, t } = useI18n();

  const mode = searchParams.get('tab') === 'register' ? 'register' : 'login';
  const redirectTarget = getRedirectTarget(location.state?.from);

  const [form, setForm] = useState(() => createInitialForm(locale));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  if (!authLoading && isAuthenticated && !submitting) {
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
      if (mode === 'register') {
        await register({
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          password: form.password,
          phone: form.phone.trim() || null,
          city: form.city.trim() || null,
          preferredLanguage: form.preferredLanguage || null,
        });
      } else {
        await login({
          email: form.email.trim(),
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
      t={t}
    />
  );
}
