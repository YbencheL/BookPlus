import { Link } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import BrandLogo from './BrandLogo.jsx';
import { useI18n } from '../context/I18nContext.jsx';

export default function Footer() {
  const { t } = useI18n();

  return (
    <footer className="bg-on-surface text-surface mt-section">
      <div className="max-w-[1280px] mx-auto px-gutter-md lg:px-gutter-xl py-gutter-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-xl">
        {/* Col 1 — Brand */}
        <div className="flex flex-col gap-3">
          <div className="bg-surface px-2.5 py-1.5 rounded self-start">
            <BrandLogo compact />
          </div>
          <p className="text-body-md text-outline-variant max-w-xs">
            {t('footer.description')}
          </p>
        </div>

        {/* Col 2 — Our Bookstores */}
        <div className="flex flex-col gap-2">
          <h3 className="text-label-md text-surface uppercase tracking-wider">
            {t('footer.bookstoresHeading')}
          </h3>
          <p className="text-body-md text-outline-variant">
            {t('footer.casablancaAddress')}
          </p>
          <p className="text-body-md text-outline-variant">
            {t('footer.rabatAddress')}
          </p>
        </div>

        {/* Col 3 — Information */}
        <div className="flex flex-col gap-2">
          <h3 className="text-label-md text-surface uppercase tracking-wider">
            {t('footer.infoHeading')}
          </h3>
          <nav aria-label={t('footer.infoAriaLabel')} className="flex flex-col gap-1.5">
            <Link
              to="/faq"
              className="text-body-md text-outline-variant hover:text-surface transition-colors duration-120"
            >
              {t('footer.faqLink')}
            </Link>
            <Link
              to="/contact"
              className="text-body-md text-outline-variant hover:text-surface transition-colors duration-120"
            >
              {t('footer.contactLink')}
            </Link>
            <Link
              to="/privacy"
              className="text-body-md text-outline-variant hover:text-surface transition-colors duration-120"
            >
              {t('footer.privacyLink')}
            </Link>
            <Link
              to="/catalog"
              className="text-body-md text-outline-variant hover:text-surface transition-colors duration-120"
            >
              {t('footer.catalogLink')}
            </Link>
          </nav>
        </div>

        {/* Col 4 — Customer Care */}
        <div className="flex flex-col gap-2">
          <h3 className="text-label-md text-surface uppercase tracking-wider">
            {t('footer.customerCareHeading')}
          </h3>
          <a
            href="mailto:contact@livremoi.ma"
            dir="ltr"
            className="text-body-md text-outline-variant hover:text-surface transition-colors duration-120 self-start"
          >
            {t('footer.email')}
          </a>
          <p className="text-body-md text-outline-variant">{t('footer.hours')}</p>
          <Link
            to="/contact"
            className="inline-flex items-center gap-1.5 text-label-md text-secondary-container hover:underline mt-1 self-start"
          >
            <MessageCircle className="w-4 h-4" aria-hidden="true" />
            <span>{t('footer.whatsappSupport')}</span>
          </Link>
        </div>
      </div>

      <div className="border-t border-on-surface-variant">
        <div className="max-w-[1280px] mx-auto px-gutter-md lg:px-gutter-xl py-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p className="text-label-sm text-outline-variant">
            {t('footer.copyright')}
          </p>
          <p className="text-label-sm text-outline-variant">
            {t('footer.paymentsAccepted')}
          </p>
        </div>
      </div>
    </footer>
  );
}
