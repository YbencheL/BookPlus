import { Link } from 'react-router-dom';
import BrandLogo from './BrandLogo.jsx';
import { useI18n } from '../context/I18nContext.jsx';

export default function Footer() {
  const { t } = useI18n();

  return (
    <footer className="bg-[#111111] text-white mt-section">
      <div className="max-w-[1280px] mx-auto px-gutter-md lg:px-gutter-xl py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-xl">
        {/* Col 1 — Brand */}
        <div className="flex flex-col gap-3">
          <Link to="/" className="self-start">
            <BrandLogo compact dark />
          </Link>
          <p className="text-body-sm text-white/65 max-w-xs leading-relaxed">
            {t('footer.description')}
          </p>
        </div>

        {/* Col 2 — Navigation */}
        <div className="flex flex-col gap-2.5">
          <h3 className="text-label-md font-bold text-white uppercase tracking-wider">
            {t('footer.infoHeading')}
          </h3>
          <nav aria-label={t('footer.infoAriaLabel')} className="flex flex-col gap-2">
            <Link
              to="/faq"
              className="text-body-sm text-white/65 hover:text-white transition-colors duration-120"
            >
              {t('footer.aboutLink')}
            </Link>
            <Link
              to="/contact"
              className="text-body-sm text-white/65 hover:text-white transition-colors duration-120"
            >
              {t('footer.bookshopsLink')}
            </Link>
            <Link
              to="/faq"
              className="text-body-sm text-white/65 hover:text-white transition-colors duration-120"
            >
              {t('footer.shippingLink')}
            </Link>
          </nav>
        </div>

        {/* Col 3 — Customer Care */}
        <div className="flex flex-col gap-2.5">
          <h3 className="text-label-md font-bold text-white uppercase tracking-wider">
            {t('footer.customerCareHeading')}
          </h3>
          <div className="flex flex-col gap-2">
            <Link
              to="/faq"
              className="text-body-sm text-white/65 hover:text-white transition-colors duration-120"
            >
              {t('footer.returnsLink')}
            </Link>
            <Link
              to="/contact"
              className="text-body-sm text-white/65 hover:text-white transition-colors duration-120"
            >
              {t('footer.contactLink')}
            </Link>
            <Link
              to="/account?tab=orders"
              className="text-body-sm text-white/65 hover:text-white transition-colors duration-120"
            >
              {t('footer.trackOrderLink')}
            </Link>
            <Link
              to="/request-book"
              className="text-body-sm text-white/65 hover:text-white transition-colors duration-120"
            >
              {t('requestBook.navLabel')}
            </Link>
          </div>
        </div>

        {/* Col 4 — Legal */}
        <div className="flex flex-col gap-2.5">
          <h3 className="text-label-md font-bold text-white uppercase tracking-wider">
            {t('footer.legalHeading')}
          </h3>
          <div className="flex flex-col gap-2">
            <Link
              to="/privacy"
              className="text-body-sm text-white/65 hover:text-white transition-colors duration-120"
            >
              {t('footer.termsLink')}
            </Link>
            <Link
              to="/privacy"
              className="text-body-sm text-white/65 hover:text-white transition-colors duration-120"
            >
              {t('footer.privacyLink')}
            </Link>
          </div>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="max-w-[1280px] mx-auto px-gutter-md lg:px-gutter-xl py-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p className="text-label-sm text-white/55">
            {t('footer.copyright')}
          </p>
          <p className="text-label-sm text-white/55">
            {t('footer.citiesFooter')}
          </p>
        </div>
      </div>
    </footer>
  );
}
