import { useI18n } from '../context/I18nContext.jsx';

export default function PrivacyPolicyPage() {
  const { t } = useI18n();

  return (
    <div className="py-gutter-md">
      <article className="max-w-3xl flex flex-col gap-gutter-lg">
        <div className="flex flex-col gap-2 pb-4 border-b border-outline-variant">
          <h1 className="text-headline-lg text-on-surface">{t('privacy.title')}</h1>
          <p className="text-label-md text-on-surface-variant">{t('privacy.updated')}</p>
        </div>

        <section className="flex flex-col gap-2">
          <h2 className="text-title-lg text-on-surface">{t('privacy.s1Title')}</h2>
          <p className="text-body-lg text-on-surface-variant text-pretty">
            {t('privacy.s1Body')}
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="text-title-lg text-on-surface">{t('privacy.s2Title')}</h2>
          <p className="text-body-lg text-on-surface-variant text-pretty">
            {t('privacy.s2Body')}
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="text-title-lg text-on-surface">{t('privacy.s3Title')}</h2>
          <p className="text-body-lg text-on-surface-variant text-pretty">
            {t('privacy.s3Body')}
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="text-title-lg text-on-surface">{t('privacy.s4Title')}</h2>
          <p className="text-body-lg text-on-surface-variant text-pretty">
            {t('privacy.s4BodyPrefix')}{' '}
            <a
              href="mailto:contact@livremoi.ma"
              dir="ltr"
              className="text-primary hover:underline"
            >
              {t('footer.email')}
            </a>
            {t('privacy.s4BodySuffix')}
          </p>
        </section>
      </article>
    </div>
  );
}
