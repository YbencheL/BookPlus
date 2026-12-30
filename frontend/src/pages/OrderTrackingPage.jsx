import { useCallback, useEffect, useState } from 'react';
import { Navigate, useLocation, useParams, useSearchParams } from 'react-router-dom';
import OrderTrackingView from '../components/OrderTrackingView.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useI18n } from '../context/I18nContext.jsx';
import { getOrderByNumber, trackOrderByEmail } from '../lib/api.js';

export default function OrderTrackingPage() {
  const { orderNumber } = useParams();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const { token, isAuthenticated, loading: authLoading } = useAuth();
  const { t } = useI18n();

  const justPlaced = searchParams.get('placed') === '1';
  const guestEmail = (searchParams.get('email') || '').trim();
  const isGuestLookup = Boolean(guestEmail);

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadOrder = useCallback(
    async (signal) => {
      if (!orderNumber) return;
      if (!isGuestLookup && (!isAuthenticated || !token)) {
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const result = isGuestLookup
          ? await trackOrderByEmail(orderNumber, guestEmail, { signal })
          : await getOrderByNumber(token, orderNumber, { signal });
        if (!signal?.aborted) {
          setOrder(result);
        }
      } catch (err) {
        if (err.name === 'AbortError') return;
        if (!signal?.aborted) {
          setOrder(null);
          setError(err.message || '');
        }
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [isGuestLookup, guestEmail, isAuthenticated, token, orderNumber],
  );

  useEffect(() => {
    if (!orderNumber) return undefined;
    if (!isGuestLookup && (authLoading || !isAuthenticated || !token)) {
      return undefined;
    }

    const controller = new AbortController();
    loadOrder(controller.signal);
    return () => controller.abort();
  }, [isGuestLookup, authLoading, isAuthenticated, token, orderNumber, loadOrder]);

  if (!isGuestLookup && !authLoading && !isAuthenticated) {
    return (
      <Navigate
        to="/auth"
        state={{ from: `${location.pathname}${location.search}` }}
        replace
      />
    );
  }

  return (
    <OrderTrackingView
      order={order}
      loading={(!isGuestLookup && authLoading) || loading}
      error={error}
      justPlaced={justPlaced}
      onRetry={() => loadOrder()}
      t={t}
    />
  );
}
