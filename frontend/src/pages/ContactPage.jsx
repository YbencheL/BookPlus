import { useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { useI18n } from '../context/I18nContext.jsx';

const TOPIC_KEYS = ['orderStatus', 'bookRequest', 'returns', 'corporate'];

const INITIAL_FORM = {
  name: '',
  email: '',
  topic: TOPIC_KEYS[0],
  orderNumber: '',
  message: '',
};

const STORE_ENTRIES = [
  {
    key: 'casablanca',
    cityKey: 'contact.casablancaCity',
    addressKey: 'contact.casablancaFullAddress',
  },
  {
    key: 'rabat',
    cityKey: 'contact.rabatCity',
    addressKey: 'contact.rabatFullAddress',
  },
];

export default function ContactPage() {
  const { t } = useI18n();
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (submitted) setSubmitted(false);
  }

  function validate() {
    const next = {};
    if (!form.name.trim()) next.name = 'contact.errors.nameRequired';
    if (!form.email.trim()) {
      next.email = 'contact.errors.emailRequired';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      next.email = 'contact.errors.emailInvalid';
    }
    if (form.message.trim().length < 10) {
      next.message = 'contact.errors.messageMin';
    }
    return next;
  }

  function handleSubmit(event) {
    event.preventDefault();
    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    setSubmitted(true);
    setForm(INITIAL_FORM);
  }

  return (
    <div className="py-gutter-md flex flex-col gap-gutter-xl">
      <div className="flex flex-col gap-2">
        <h1 className="text-headline-lg text-on-surface">{t('contact.title')}</h1>
        <p className="text-body-lg text-on-surface-variant max-w-2xl">
          {t('contact.subtitle')}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
        {/* Contact Form */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="lg:col-span-7 bg-surface-container rounded-lg p-6 sm:p-8 flex flex-col gap-gutter-md"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="c-name" className="text-label-md text-on-surface">
                {t('contact.fullNameLabel')}
              </label>
              <input
                id="c-name"
                type="text"
                value={form.name}
                onChange={(e) => updateField('name', e.target.value)}
                placeholder={t('contact.fullNamePlaceholder')}
                aria-invalid={Boolean(errors.name)}
                className="px-3.5 py-2.5 rounded bg-surface border border-outline-variant text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
              {errors.name && (
                <p className="text-label-sm text-error" role="alert">
                  {t(errors.name)}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="c-email" className="text-label-md text-on-surface">
                {t('contact.emailLabel')}
              </label>
              <input
                id="c-email"
                type="email"
                dir="ltr"
                value={form.email}
                onChange={(e) => updateField('email', e.target.value)}
                placeholder={t('contact.emailPlaceholder')}
                aria-invalid={Boolean(errors.email)}
                className="px-3.5 py-2.5 rounded bg-surface border border-outline-variant text-body-md text-on-surface text-start focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
              {errors.email && (
                <p className="text-label-sm text-error" role="alert">
                  {t(errors.email)}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="c-topic" className="text-label-md text-on-surface">
                {t('contact.topicLabel')}
              </label>
              <select
                id="c-topic"
                value={form.topic}
                onChange={(e) => updateField('topic', e.target.value)}
                className="px-3.5 py-2.5 rounded bg-surface border border-outline-variant text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              >
                {TOPIC_KEYS.map((topicKey) => (
                  <option key={topicKey} value={topicKey}>
                    {t(`contact.topics.${topicKey}`)}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="c-order" className="text-label-md text-on-surface">
                {t('contact.orderNumberLabel')}
              </label>
              <input
                id="c-order"
                type="text"
                dir="ltr"
                value={form.orderNumber}
                onChange={(e) => updateField('orderNumber', e.target.value)}
                placeholder={t('contact.orderNumberPlaceholder')}
                className="px-3.5 py-2.5 rounded bg-surface border border-outline-variant text-body-md text-on-surface text-start tabular-nums focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="c-message" className="text-label-md text-on-surface">
              {t('contact.messageLabel')}
            </label>
            <textarea
              id="c-message"
              rows="5"
              value={form.message}
              onChange={(e) => updateField('message', e.target.value)}
              placeholder={t('contact.messagePlaceholder')}
              aria-invalid={Boolean(errors.message)}
              className="px-3.5 py-2.5 rounded bg-surface border border-outline-variant text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
            {errors.message && (
              <p className="text-label-sm text-error" role="alert">
                {t(errors.message)}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-3">
            <button
              type="submit"
              className="px-6 py-3 rounded bg-primary hover:bg-primary-hover text-on-primary text-label-lg self-start transition-colors duration-120"
            >
              {t('contact.submitButton')}
            </button>

            {submitted && (
              <div
                role="status"
                className="px-4 py-3 rounded bg-secondary-container text-on-secondary-container text-body-md"
              >
                <p className="font-semibold">{t('contact.submittedTitle')}</p>
                <p className="text-label-sm mt-0.5">
                  {t('contact.submittedBody')}{' '}
                  <a
                    href="mailto:contact@livremoi.ma"
                    dir="ltr"
                    className="underline"
                  >
                    {t('footer.email')}
                  </a>
                </p>
              </div>
            )}
          </div>
        </form>

        {/* Bookstores & Direct Channels */}
        <aside className="lg:col-span-5 flex flex-col gap-gutter-md">
          {STORE_ENTRIES.map((store) => (
            <div
              key={store.key}
              className="bg-surface-container rounded-lg p-6 flex flex-col gap-3"
            >
              <h2 className="text-title-lg text-on-surface">
                {t('contact.storeTitle', { city: t(store.cityKey) })}
              </h2>
              <p className="text-body-md text-on-surface-variant">
                {t(store.addressKey)}
              </p>
              <p className="text-label-sm text-on-surface">{t('contact.storeHours')}</p>
            </div>
          ))}

          <div className="bg-secondary-container rounded-lg p-6 flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <MessageCircle
                className="w-[22px] h-[22px] text-on-secondary-container shrink-0"
                aria-hidden="true"
              />
              <h2 className="text-title-md text-on-secondary-container">
                {t('contact.whatsappTitle')}
              </h2>
            </div>
            <p className="text-body-md text-on-secondary-container">
              {t('contact.whatsappDesc')}
            </p>
            <a
              href="https://wa.me/212600123456"
              target="_blank"
              rel="noopener noreferrer"
              dir="ltr"
              className="mt-1 inline-flex items-center gap-1.5 text-label-md text-on-secondary-container underline self-start"
            >
              +212 6 00 12 34 56
            </a>
          </div>
        </aside>
      </div>
    </div>
  );
}
