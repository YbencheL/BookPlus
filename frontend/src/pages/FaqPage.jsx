import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useI18n } from '../context/I18nContext.jsx';

const FAQ_KEYS = ['delivery', 'cod', 'irlPhotos', 'pickup', 'returns'];

export default function FaqPage() {
  const { t } = useI18n();
  const [openId, setOpenId] = useState(FAQ_KEYS[0]);

  return (
    <div className="py-gutter-md flex flex-col gap-gutter-xl">
      <div className="max-w-3xl flex flex-col gap-2">
        <h1 className="text-headline-lg text-on-surface">{t('faq.title')}</h1>
        <p className="text-body-lg text-on-surface-variant">{t('faq.subtitle')}</p>
      </div>

      <div className="max-w-3xl flex flex-col gap-3">
        {FAQ_KEYS.map((id) => {
          const isOpen = openId === id;
          return (
            <div key={id} className="bg-surface-container rounded-lg overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenId(isOpen ? null : id)}
                aria-expanded={isOpen}
                aria-controls={`faq-panel-${id}`}
                className="w-full p-5 text-start flex items-center justify-between gap-4"
              >
                <span className="text-title-md text-on-surface">
                  {t(`faq.items.${id}.q`)}
                </span>
                {isOpen ? (
                  <ChevronUp
                    className="w-5 h-5 text-on-surface shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <ChevronDown
                    className="w-5 h-5 text-on-surface shrink-0"
                    aria-hidden="true"
                  />
                )}
              </button>
              {isOpen && (
                <div id={`faq-panel-${id}`} className="px-5 pb-5">
                  <p className="text-body-md text-on-surface-variant">
                    {t(`faq.items.${id}.a`)}
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="max-w-3xl bg-surface-container rounded-lg p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-title-md text-on-surface">{t('faq.ctaTitle')}</h2>
          <p className="text-body-md text-on-surface-variant">{t('faq.ctaDesc')}</p>
        </div>
        <Link
          to="/contact"
          className="px-5 py-2.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-label-md self-start sm:self-auto transition-colors duration-120"
        >
          {t('faq.ctaButton')}
        </Link>
      </div>
    </div>
  );
}
