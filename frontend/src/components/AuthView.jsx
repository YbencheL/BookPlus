import { useState } from 'react';
import {
  AlertCircle,
  Banknote,
  Camera,
  Eye,
  EyeOff,
  Loader2,
  Truck,
} from 'lucide-react';

const MOROCCAN_CITIES = [
  'Casablanca',
  'Rabat',
  'Marrakech',
  'Tangier',
  'Agadir',
  'Fes',
  'Meknes',
  'Oujda',
  'Kenitra',
  'Tetouan',
  'Salé',
  'Mohammedia',
  'El Jadida',
  'Essaouira',
];

const PREFERRED_LANGUAGES = [
  { code: 'FR', labelKey: 'language.fr' },
  { code: 'EN', labelKey: 'language.en' },
  { code: 'AR', labelKey: 'language.ar' },
  { code: 'MA', labelKey: 'language.ma' },
];

export default function AuthView({
  mode = 'login',
  onModeChange,
  form = {},
  onFieldChange,
  onSubmit,
  submitting = false,
  error = null,
  fieldErrors = null,
  googleEnabled = false,
  googleButtonRef = null,
  googleLoading = false,
  t,
}) {
  const [showPassword, setShowPassword] = useState(false);

  const isRegister = mode === 'register';
  const errors = fieldErrors || {};

  function getFieldError(name) {
    return errors[name] || null;
  }

  function inputClass(name, extra = '') {
    const hasError = Boolean(getFieldError(name));
    return `w-full px-3.5 py-2.5 rounded border text-body-md text-on-surface placeholder:text-on-surface-variant/70 text-start transition-colors duration-120 focus:outline-none focus:ring-1 ${
      hasError
        ? 'border-error ring-1 ring-error/30 bg-primary-container/20 focus:border-error focus:ring-error/40'
        : 'bg-surface border-outline-variant focus:border-primary focus:ring-primary'
    } ${extra}`;
  }

  function switchMode(nextMode) {
    setShowPassword(false);
    if (typeof onModeChange === 'function' && nextMode !== mode) {
      onModeChange(nextMode);
    }
  }

  function handleChange(fieldName) {
    return (event) => {
      if (typeof onFieldChange === 'function') {
        onFieldChange(fieldName, event.target.value);
      }
    };
  }

  return (
    <div className="py-4 lg:py-gutter-md grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg lg:gap-gutter-xl items-center">
      {/* Left Column: Warm Editorial Bookstore Showcase (Stitch Screen 5) */}
      <section
        aria-label={t('auth.benefitsHeading')}
        className="lg:col-span-6 bg-surface-container rounded-lg p-6 sm:p-8 flex flex-col gap-gutter-lg"
      >
        <div className="flex flex-col gap-2.5">
          <span className="px-3 py-1 rounded-full bg-on-surface text-surface text-label-sm self-start">
            {t('common.brandTagline')}
          </span>
          <h1 className="font-display text-display-lg-mobile sm:text-display-lg text-on-surface text-balance">
            {isRegister ? t('auth.registerTitle') : t('auth.loginTitle')}
          </h1>
          <p className="text-body-lg text-on-surface-variant text-pretty">
            {isRegister ? t('auth.registerSubtitle') : t('auth.loginSubtitle')}
          </p>
        </div>

        {/* Typographic & Vector Editorial Composition (No broken/placeholder photos) */}
        <div className="grid grid-cols-12 gap-3 items-stretch" aria-hidden="true">
          <div className="col-span-7 rounded-md bg-on-surface text-surface p-5 flex flex-col justify-between min-h-[212px] relative overflow-hidden">
            <div className="absolute top-0 end-6 w-3.5 h-11 bg-primary rounded-b-xs" />
            <div className="flex flex-wrap gap-1.5 pe-8">
              {['FR', 'EN', 'AR', 'MA'].map((code) => (
                <span
                  key={code}
                  className="px-2 py-0.5 rounded-full border border-surface/25 text-label-sm font-semibold tabular-nums text-surface/90"
                >
                  {code}
                </span>
              ))}
            </div>
            <div className="my-4">
              <svg viewBox="0 0 220 76" className="w-full h-auto" focusable="false">
                {/* Stylized open book */}
                <path
                  d="M12 62 C52 54, 88 56, 110 66 C132 56, 168 54, 208 62 L208 16 C168 8, 132 10, 110 20 C88 10, 52 8, 12 16 Z"
                  fill="#1C1C1C"
                  stroke="#FFFFFF"
                  strokeOpacity="0.24"
                  strokeWidth="1.5"
                />
                <line x1="110" y1="20" x2="110" y2="66" stroke="#CC0000" strokeWidth="2" />
                <g stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="2" strokeLinecap="round">
                  <line x1="28" y1="26" x2="90" y2="29" />
                  <line x1="28" y1="36" x2="84" y2="39" />
                  <line x1="28" y1="46" x2="72" y2="48" />
                  <line x1="130" y1="29" x2="192" y2="26" />
                  <line x1="136" y1="39" x2="192" y2="36" />
                  <line x1="148" y1="48" x2="192" y2="46" />
                </g>
              </svg>
            </div>
            <div className="flex items-end justify-between gap-2 pt-2 border-t border-surface/15">
              <div>
                <p className="text-label-sm text-outline-variant">
                  {t('common.brandName')}
                </p>
                <p className="text-title-md text-surface tabular-nums">
                  {t('home.trust.photosTitle')}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-label-sm text-secondary-container shrink-0">
                <span className="w-2 h-2 rounded-full bg-secondary-container" />
                {t('common.inStock')}
              </span>
            </div>
          </div>

          <div className="col-span-5 flex flex-col gap-3">
            <div className="flex-1 rounded-md bg-surface border border-outline-variant p-4 flex flex-col justify-between">
              <div className="flex items-end gap-1.5 h-12">
                <span className="w-3.5 h-11 rounded-[2px] bg-primary" />
                <span className="w-3 h-8 rounded-[2px] bg-on-surface" />
                <span className="w-4 h-12 rounded-[2px] bg-secondary" />
                <span className="w-3 h-9 rounded-[2px] bg-surface-variant border border-outline-variant" />
                <span className="w-3.5 h-10 rounded-[2px] bg-on-surface/80" />
              </div>
              <div className="pt-3">
                <p className="font-display text-headline-md text-on-surface tabular-nums leading-none">
                  3M+
                </p>
                <p className="text-label-sm text-on-surface-variant mt-1">
                  {t('nav.allBooks')}
                </p>
              </div>
            </div>

            <div className="rounded-md bg-surface border border-outline-variant p-4 flex flex-col gap-1.5">
              <div className="inline-flex items-center gap-1.5 text-secondary">
                <span className="w-2 h-2 rounded-full bg-secondary" />
                <span className="text-label-sm font-semibold">
                  {t('common.codAvailable')}
                </span>
              </div>
              <p className="text-label-sm text-on-surface-variant tabular-nums" dir="ltr">
                24–72h · COD &amp; CMI
              </p>
            </div>
          </div>
        </div>

        {/* Member Benefits */}
        <div className="flex flex-col gap-3 pt-4 border-t border-outline-variant">
          <p className="text-label-md font-semibold text-on-surface text-start">
            {t('auth.benefitsHeading')}
          </p>
          <ul className="flex flex-col gap-2.5">
            <li className="flex items-start gap-2.5">
              <Truck className="w-[18px] h-[18px] text-primary shrink-0 mt-0.5 rtl-flip" aria-hidden="true" />
              <span className="text-body-md text-on-surface-variant text-start">
                {t('auth.benefit1')}
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <Banknote className="w-[18px] h-[18px] text-primary shrink-0 mt-0.5" aria-hidden="true" />
              <span className="text-body-md text-on-surface-variant text-start">
                {t('auth.benefit2')}
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <Camera className="w-[18px] h-[18px] text-primary shrink-0 mt-0.5" aria-hidden="true" />
              <span className="text-body-md text-on-surface-variant text-start">
                {t('auth.benefit3')}
              </span>
            </li>
          </ul>
        </div>
      </section>

      {/* Right Column: White Auth Card with crisp 1px #E5E5E5 border */}
      <div className="lg:col-span-6 flex justify-center lg:justify-end">
        <div className="w-full max-w-md bg-surface border border-outline-variant rounded-lg p-6 sm:p-8 flex flex-col gap-gutter-lg shadow-[0_1px_2px_rgba(17,17,17,0.04)]">
          {/* Interactive Tab Switcher: Sign In / Create Account */}
          <div
            role="tablist"
            aria-label={t('header.accountMenuTitle')}
            className="grid grid-cols-2 border-b border-outline-variant"
          >
            <button
              id="tab-signin"
              type="button"
              role="tab"
              aria-selected={!isRegister}
              aria-controls="form-signin"
              onClick={() => switchMode('login')}
              className={`pb-3 pt-1 text-label-lg text-center border-b-2 -mb-px transition-colors duration-120 ${
                !isRegister
                  ? 'border-primary text-primary font-semibold'
                  : 'border-transparent text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {t('auth.loginTab')}
            </button>
            <button
              id="tab-register"
              type="button"
              role="tab"
              aria-selected={isRegister}
              aria-controls="form-register"
              onClick={() => switchMode('register')}
              className={`pb-3 pt-1 text-label-lg text-center border-b-2 -mb-px transition-colors duration-120 ${
                isRegister
                  ? 'border-primary text-primary font-semibold'
                  : 'border-transparent text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {t('auth.registerTab')}
            </button>
          </div>

          {/* Inline Error Alert Banner (#auth-error-alert) */}
          {error && (
            <div
              id="auth-error-alert"
              role="alert"
              className="p-3.5 rounded-md bg-primary-container border border-error/25 text-on-primary-container flex items-start gap-2.5"
            >
              <AlertCircle className="w-[18px] h-[18px] text-error shrink-0 mt-0.5" aria-hidden="true" />
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="text-label-md font-semibold">
                  {t('common.somethingWentWrong')}
                </span>
                <span className="text-body-md text-on-primary-container/90 break-words">
                  {error}
                </span>
              </div>
            </div>
          )}

          {/* Auth Form */}
          <form
            id={isRegister ? 'form-register' : 'form-signin'}
            role="tabpanel"
            aria-labelledby={isRegister ? 'tab-register' : 'tab-signin'}
            onSubmit={onSubmit}
            noValidate
            className="flex flex-col gap-gutter-md"
          >
            {isRegister && (
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="auth-full-name"
                  className="text-label-md text-on-surface text-start"
                >
                  {t('auth.fullNameLabel')}
                </label>
                <input
                  id="auth-full-name"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  value={form.fullName ?? ''}
                  onChange={handleChange('fullName')}
                  placeholder={t('auth.fullNamePlaceholder')}
                  aria-invalid={Boolean(getFieldError('fullName'))}
                  aria-describedby={getFieldError('fullName') ? 'auth-full-name-error' : undefined}
                  className={inputClass('fullName')}
                />
                {getFieldError('fullName') && (
                  <p id="auth-full-name-error" role="alert" className="text-label-sm text-error text-start">
                    {getFieldError('fullName')}
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="auth-email"
                className="text-label-md text-on-surface text-start"
              >
                {t('auth.emailLabel')}
              </label>
              <input
                id="auth-email"
                name="email"
                type="email"
                dir="ltr"
                autoComplete="email"
                value={form.email ?? ''}
                onChange={handleChange('email')}
                placeholder={t('auth.emailPlaceholder')}
                aria-invalid={Boolean(getFieldError('email'))}
                aria-describedby={getFieldError('email') ? 'auth-email-error' : undefined}
                className={inputClass('email')}
              />
              {getFieldError('email') && (
                <p
                  id="auth-email-error"
                  role="alert"
                  className="text-label-sm font-medium text-error text-start inline-flex items-start gap-1.5"
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{getFieldError('email')}</span>
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="auth-password"
                className="text-label-md text-on-surface text-start"
              >
                {t('auth.passwordLabel')}
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  value={form.password ?? ''}
                  onChange={handleChange('password')}
                  placeholder={isRegister ? t('auth.passwordHint') : t('auth.passwordPlaceholder')}
                  aria-invalid={Boolean(getFieldError('password'))}
                  aria-describedby={
                    getFieldError('password')
                      ? 'auth-password-error'
                      : isRegister
                        ? 'auth-password-hint'
                        : undefined
                  }
                  className={inputClass('password', 'pe-10')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={t('auth.passwordLabel')}
                  aria-pressed={showPassword}
                  className="absolute inset-y-0 end-0 px-3 inline-flex items-center text-on-surface-variant hover:text-on-surface transition-colors duration-120 rounded-e"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {getFieldError('password') ? (
                <p id="auth-password-error" role="alert" className="text-label-sm text-error text-start">
                  {getFieldError('password')}
                </p>
              ) : (
                isRegister && (
                  <p id="auth-password-hint" className="text-label-sm text-on-surface-variant text-start">
                    {t('auth.passwordHint')}
                  </p>
                )
              )}
            </div>

            {isRegister && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="auth-phone"
                      className="text-label-md text-on-surface text-start flex items-center justify-between gap-2"
                    >
                      <span>{t('auth.phoneLabel')}</span>
                      <span className="text-label-sm font-normal text-on-surface-variant">
                        {t('common.optional')}
                      </span>
                    </label>
                    <input
                      id="auth-phone"
                      name="phone"
                      type="tel"
                      dir="ltr"
                      autoComplete="tel"
                      value={form.phone ?? ''}
                      onChange={handleChange('phone')}
                      placeholder={t('auth.phonePlaceholder')}
                      aria-invalid={Boolean(getFieldError('phone'))}
                      aria-describedby={getFieldError('phone') ? 'auth-phone-error' : undefined}
                      className={inputClass('phone', 'tabular-nums')}
                    />
                    {getFieldError('phone') && (
                      <p id="auth-phone-error" role="alert" className="text-label-sm text-error text-start">
                        {getFieldError('phone')}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="auth-city"
                      className="text-label-md text-on-surface text-start flex items-center justify-between gap-2"
                    >
                      <span>{t('auth.cityLabel')}</span>
                      <span className="text-label-sm font-normal text-on-surface-variant">
                        {t('common.optional')}
                      </span>
                    </label>
                    <input
                      id="auth-city"
                      name="city"
                      type="text"
                      list="auth-city-options"
                      autoComplete="address-level2"
                      value={form.city ?? ''}
                      onChange={handleChange('city')}
                      placeholder={t('auth.cityPlaceholder')}
                      aria-invalid={Boolean(getFieldError('city'))}
                      aria-describedby={getFieldError('city') ? 'auth-city-error' : undefined}
                      className={inputClass('city')}
                    />
                    <datalist id="auth-city-options">
                      {MOROCCAN_CITIES.map((city) => (
                        <option key={city} value={city} />
                      ))}
                    </datalist>
                    {getFieldError('city') && (
                      <p id="auth-city-error" role="alert" className="text-label-sm text-error text-start">
                        {getFieldError('city')}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="auth-preferred-language"
                    className="text-label-md text-on-surface text-start flex items-center justify-between gap-2"
                  >
                    <span>{t('auth.preferredLanguageLabel')}</span>
                    <span className="text-label-sm font-normal text-on-surface-variant">
                      {t('common.optional')}
                    </span>
                  </label>
                  <select
                    id="auth-preferred-language"
                    name="preferredLanguage"
                    value={form.preferredLanguage ?? ''}
                    onChange={handleChange('preferredLanguage')}
                    aria-invalid={Boolean(getFieldError('preferredLanguage'))}
                    aria-describedby={
                      getFieldError('preferredLanguage')
                        ? 'auth-preferred-language-error'
                        : undefined
                    }
                    className={inputClass('preferredLanguage')}
                  >
                    <option value="">—</option>
                    {PREFERRED_LANGUAGES.map((lang) => (
                      <option key={lang.code} value={lang.code}>
                        {`${t(lang.labelKey)} (${lang.code})`}
                      </option>
                    ))}
                  </select>
                  {getFieldError('preferredLanguage') && (
                    <p
                      id="auth-preferred-language-error"
                      role="alert"
                      className="text-label-sm text-error text-start"
                    >
                      {getFieldError('preferredLanguage')}
                    </p>
                  )}
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={submitting}
              aria-busy={submitting}
              className="w-full py-3 px-4 mt-1 rounded bg-primary hover:bg-primary-hover disabled:opacity-65 disabled:cursor-not-allowed text-on-primary text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-120"
            >
              {submitting && (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
              )}
              <span>
                {submitting
                  ? isRegister
                    ? t('auth.submittingRegister')
                    : t('auth.submittingLogin')
                  : isRegister
                    ? t('auth.submitRegister')
                    : t('auth.submitLogin')}
              </span>
            </button>
          </form>

          {/* Google OAuth Sign-In */}
          {googleEnabled && (
            <div className="flex flex-col gap-3.5">
              <div className="flex items-center gap-3" role="separator">
                <div className="flex-1 h-px bg-outline-variant" />
                <span className="text-label-sm font-medium text-on-surface-variant uppercase tracking-wide shrink-0">
                  {t('auth.orDivider')}
                </span>
                <div className="flex-1 h-px bg-outline-variant" />
              </div>

              <div className="relative flex items-center justify-center min-h-[44px] w-full rounded-md">
                <div
                  ref={googleButtonRef}
                  className="w-full flex items-center justify-center [&>iframe]:max-w-full"
                />
                {googleLoading && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="absolute inset-0 rounded-md bg-surface/85 backdrop-blur-[1px] border border-outline-variant flex items-center justify-center gap-2 text-label-md text-on-surface"
                  >
                    <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" aria-hidden="true" />
                    <span>{t('auth.googleLoading')}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Mode Switch Footer */}
          <div className="pt-4 border-t border-outline-variant text-center">
            <p className="text-body-md text-on-surface-variant">
              {isRegister ? t('auth.switchToLoginPrompt') : t('auth.switchToRegisterPrompt')}{' '}
              <button
                type="button"
                onClick={() => switchMode(isRegister ? 'login' : 'register')}
                className="text-primary hover:text-primary-hover font-semibold hover:underline"
              >
                {isRegister ? t('auth.switchToLoginAction') : t('auth.switchToRegisterAction')}
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
