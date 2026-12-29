import { Link } from 'react-router-dom';

const UTILITY_LINKS = [
  { key: 'newest', labelKey: 'nav.newArrivals', to: '/catalog?sort=newest' },
  { key: 'instock', labelKey: 'nav.inStockNow', to: '/catalog?inStockOnly=true' },
  { key: 'lowprice', labelKey: 'nav.lowPrices', to: '/catalog?sort=price_asc' },
  { key: 'orders', labelKey: 'nav.trackOrder', to: '/account?tab=orders' },
];

export default function UtilityBar({ activeKey = null, t }) {
  return (
    <nav
      aria-label={t('nav.ariaLabel')}
      className="bg-on-surface text-surface"
    >
      <div className="max-w-[1280px] mx-auto px-gutter-md lg:px-gutter-xl h-10 flex items-center justify-start gap-gutter-lg overflow-x-auto no-scrollbar">
        {UTILITY_LINKS.map((item) => {
          const isActive = activeKey === item.key;
          return (
            <Link
              key={item.key}
              to={item.to}
              aria-current={isActive ? 'page' : undefined}
              className={`text-label-md whitespace-nowrap shrink-0 transition-colors duration-120 ${
                isActive
                  ? 'bg-primary text-on-primary px-3 py-1 rounded-sm'
                  : 'text-surface hover:text-primary-container py-1'
              }`}
            >
              {t(item.labelKey)}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
