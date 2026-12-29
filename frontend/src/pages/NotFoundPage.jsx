import { Link } from 'react-router-dom';
import { BookOpen, CreditCard, PackageX, SearchX } from 'lucide-react';
import { useI18n } from '../context/I18nContext.jsx';

export default function NotFoundPage() {
  const { t } = useI18n();

  return (
    <div className="py-gutter-md flex flex-col gap-gutter-xl">
      {/* 404 Page Not Found Hero */}
      <section
        aria-labelledby="notfound-heading"
        className="bg-surface-container rounded-lg p-8 sm:p-12 flex flex-col items-center text-center gap-gutter-md"
      >
        <span className="w-16 h-16 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center">
          <BookOpen className="w-8 h-8" aria-hidden="true" />
        </span>
        <span className="px-3 py-1 rounded-full bg-on-surface text-surface text-label-sm tabular-nums">
          {t('notFound.badge')}
        </span>
        <h1
          id="notfound-heading"
          className="text-display-lg-mobile sm:text-display-lg text-on-surface text-balance max-w-xl"
        >
          {t('notFound.title')}
        </h1>
        <p className="text-body-lg text-on-surface-variant max-w-lg text-pretty">
          {t('notFound.description')}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            to="/"
            className="px-6 py-3 rounded bg-primary hover:bg-primary-hover text-on-primary text-label-lg transition-colors duration-120"
          >
            {t('notFound.backHome')}
          </Link>
          <Link
            to="/catalog"
            className="px-6 py-3 rounded bg-surface border border-outline-variant hover:bg-surface-variant text-on-surface text-label-lg transition-colors duration-120"
          >
            {t('notFound.browseAll')}
          </Link>
        </div>
      </section>

      {/* Storefront Error & Empty Helper Cards */}
      <section
        aria-labelledby="error-patterns-heading"
        className="flex flex-col gap-gutter-md"
      >
        <h2 id="error-patterns-heading" className="text-headline-md text-on-surface">
          {t('notFound.helpHeading')}
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg">
          <article className="bg-surface-container rounded-lg p-6 flex flex-col gap-3">
            <div className="flex items-center gap-2 text-error">
              <CreditCard className="w-[22px] h-[22px] shrink-0" aria-hidden="true" />
              <h3 className="text-title-md text-on-surface">
                {t('notFound.paymentTitle')}
              </h3>
            </div>
            <p className="text-body-md text-on-surface-variant text-pretty">
              {t('notFound.paymentDesc')}
            </p>
            <Link
              to="/faq"
              className="mt-auto px-4 py-2 rounded bg-primary hover:bg-primary-hover text-on-primary text-label-sm self-start transition-colors duration-120"
            >
              {t('notFound.paymentCta')}
            </Link>
          </article>

          <article className="bg-surface-container rounded-lg p-6 flex flex-col gap-3">
            <div className="flex items-center gap-2 text-on-surface">
              <SearchX className="w-[22px] h-[22px] shrink-0" aria-hidden="true" />
              <h3 className="text-title-md text-on-surface">
                {t('notFound.noBooksTitle')}
              </h3>
            </div>
            <p className="text-body-md text-on-surface-variant text-pretty">
              {t('notFound.noBooksDesc')}
            </p>
            <Link
              to="/catalog"
              className="mt-auto px-4 py-2 rounded bg-surface border border-outline-variant hover:bg-surface-variant text-on-surface text-label-sm self-start transition-colors duration-120"
            >
              {t('notFound.noBooksCta')}
            </Link>
          </article>

          <article className="bg-surface-container rounded-lg p-6 flex flex-col gap-3">
            <div className="flex items-center gap-2 text-warning">
              <PackageX className="w-[22px] h-[22px] shrink-0" aria-hidden="true" />
              <h3 className="text-title-md text-on-surface">
                {t('notFound.outOfStockTitle')}
              </h3>
            </div>
            <p className="text-body-md text-on-surface-variant text-pretty">
              {t('notFound.outOfStockDesc')}
            </p>
            <Link
              to="/contact"
              className="mt-auto px-4 py-2 rounded bg-on-surface hover:bg-primary text-surface text-label-sm self-start transition-colors duration-120"
            >
              {t('notFound.outOfStockCta')}
            </Link>
          </article>
        </div>
      </section>
    </div>
  );
}
