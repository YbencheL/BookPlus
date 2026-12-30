import { useCallback, useEffect, useState } from 'react';
import { Truck } from 'lucide-react';
import { useI18n } from '../context/I18nContext.jsx';
import { getShippingCities } from '../lib/api.js';

const TRANSLATED_CITY_KEYS = new Set([
  'casablanca',
  'rabat',
  'marrakech',
  'agadir',
  'tangier',
  'fes',
]);

function normalizeCityKey(cityName) {
  return String(cityName || '')
    .trim()
    .toLowerCase();
}

function formatFeeValue(feeMad) {
  const num = Number(feeMad);
  return Number.isFinite(num) ? num.toFixed(2) : '—';
}

export default function DeliveryEstimator() {
  const { t } = useI18n();
  const [cities, setCities] = useState([]);
  const [selectedCity, setSelectedCity] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadCities = useCallback(async (signal) => {
    setLoading(true);
    setError(null);
    try {
      const data = await getShippingCities({ signal });
      const list = Array.isArray(data) ? data : [];
      setCities(list);
      setSelectedCity((prev) =>
        list.some((item) => item.city === prev) ? prev : list[0]?.city || '',
      );
    } catch (err) {
      if (err.name === 'AbortError') return;
      setError(err.message || '');
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadCities(controller.signal);
    return () => controller.abort();
  }, [loadCities]);

  const selected =
    cities.find((item) => item.city === selectedCity) || cities[0] || null;
  const selectedKey = selected ? normalizeCityKey(selected.city) : '';
  const hasCityNote = TRANSLATED_CITY_KEYS.has(selectedKey);

  function getCityLabel(cityName) {
    const key = normalizeCityKey(cityName);
    return TRANSLATED_CITY_KEYS.has(key)
      ? t(`delivery.cities.${key}.label`)
      : cityName;
  }

  return (
    <article className="border-t border-outline-variant/80 pt-5 flex flex-col gap-3.5">
      <header className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Truck className="w-[18px] h-[18px] text-secondary shrink-0" aria-hidden="true" />
          <h2 className="text-title-md text-on-surface font-semibold">{t('delivery.title')}</h2>
        </div>
        <span className="text-label-sm text-secondary font-semibold">
          {t('common.codAvailable')}
        </span>
      </header>

      {loading && (
        <div className="flex flex-col gap-3 animate-pulse" aria-busy="true">
          <div className="h-4 w-40 rounded bg-surface-container" />
          <div className="h-10 w-full rounded bg-surface-container" />
          <div className="grid grid-cols-2 gap-gutter-sm pt-2 border-t border-outline-variant">
            <div className="h-10 rounded bg-surface-container" />
            <div className="h-10 rounded bg-surface-container" />
          </div>
          <span className="sr-only">{t('common.loading')}</span>
        </div>
      )}

      {!loading && error !== null && (
        <div className="flex flex-col gap-2" role="alert">
          <p className="text-body-md text-error">
            {error || t('common.somethingWentWrong')}
          </p>
          <button
            type="button"
            onClick={() => loadCities()}
            className="text-label-md text-primary hover:underline self-start"
          >
            {t('common.retry')}
          </button>
        </div>
      )}

      {!loading && error === null && selected && (
        <>
          <label className="flex flex-col gap-1.5 w-full">
            <span className="text-label-md text-on-surface-variant">
              {t('delivery.selectCity')}
            </span>
            <select
              value={selected.city}
              onChange={(e) => setSelectedCity(e.target.value)}
              className="w-full rounded border border-outline-variant bg-background px-3 py-2.5 text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            >
              {cities.map((item) => (
                <option key={item.city} value={item.city}>
                  {getCityLabel(item.city)}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-gutter-sm pt-2 border-t border-outline-variant">
            <div className="flex flex-col gap-0.5">
              <span className="text-label-sm text-on-surface-variant">
                {t('delivery.shippingCost')}
              </span>
              <span className="text-title-md text-on-surface tabular-nums" dir="ltr">
                {t('delivery.feeValue', { fee: formatFeeValue(selected.feeMad) })}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-label-sm text-on-surface-variant">
                {t('delivery.estimatedDelivery')}
              </span>
              <span className="text-title-md text-secondary tabular-nums" dir="ltr">
                {selected.estimatedDelivery}
              </span>
            </div>
          </div>

          <p className="text-body-md text-on-surface-variant">
            {hasCityNote
              ? t('delivery.freeThresholdNote', {
                  note: t(`delivery.cities.${selectedKey}.note`),
                })
              : t('common.codAvailable')}
          </p>
        </>
      )}

      {!loading && error === null && !selected && (
        <p className="text-body-md text-on-surface-variant">
          {t('common.somethingWentWrong')}
        </p>
      )}
    </article>
  );
}
