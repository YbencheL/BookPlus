import { useEffect, useState } from 'react';
import RequestBookView from '../components/RequestBookView.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useI18n } from '../context/I18nContext.jsx';
import { submitBookRequest } from '../lib/api.js';
import { isValidEmail, normalizeEmail } from '../lib/validation.js';

function createInitialForm(user) {
  return {
    title: '',
    author: '',
    isbn: '',
    language: 'FR',
    email: user?.email || '',
    notes: '',
  };
}

export default function RequestBookPage() {
  const { user, token } = useAuth();
  const { t } = useI18n();

  const [form, setForm] = useState(() => createInitialForm(user));
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (user?.email) {
      setForm((prev) => (prev.email ? prev : { ...prev, email: user.email }));
    }
  }, [user?.email]);

  function handleFieldChange(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (error) setError('');
    if (success) setSuccess('');
  }

  async function handleSubmit(event) {
    if (event && typeof event.preventDefault === 'function') {
      event.preventDefault();
    }

    const title = String(form.title ?? form.bookTitle ?? '').trim();
    const author = String(form.author ?? '').trim();
    const isbn = String(form.isbn ?? '').trim();
    const language = String(form.language ?? '').trim();
    const normalizedEmail = normalizeEmail(form.email ?? user?.email ?? '');
    const notes = String(form.notes ?? '').trim();

    setError('');
    setSuccess('');

    if (!title) {
      setError(t('common.somethingWentWrong'));
      return;
    }

    if (normalizedEmail && !isValidEmail(normalizedEmail)) {
      setError(t('auth.invalidEmail'));
      return;
    }

    setSubmitting(true);
    try {
      await submitBookRequest(
        {
          title,
          author: author || null,
          isbn: isbn || null,
          language: language || null,
          email: normalizedEmail || null,
          notes: notes || null,
        },
        token || null,
      );
      setSuccess(t('requestBook.success'));
      setForm(createInitialForm(user));
    } catch (err) {
      setError(err.message || t('common.somethingWentWrong'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <RequestBookView
      form={form}
      onFieldChange={handleFieldChange}
      onSubmit={handleSubmit}
      submitting={submitting}
      success={success}
      error={error}
      t={t}
    />
  );
}
