import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, Heart, Loader2, ShoppingCart } from 'lucide-react';
import BookCover from './BookCover.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useI18n } from '../context/I18nContext.jsx';
import { useQuickPreview } from '../context/QuickPreviewContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { addToWishlist, removeFromWishlist } from '../lib/api.js';
import {
  displayIsbn,
  formatCompactBadge,
  formatMad,
  getBookPath,
  joinAuthors,
} from '../lib/format.js';

const KNOWN_FORMATS = new Set(['PAPERBACK', 'HARDCOVER', 'POCKET']);

export default function BookCard({ book }) {
  const { t } = useI18n();
  const { token, isAuthenticated } = useAuth();
  const { addItem } = useCart();
  const { openQuickPreview } = useQuickPreview();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [adding, setAdding] = useState(false);
  const [saved, setSaved] = useState(() => Boolean(book?.inWishlist));
  const [wishlistBusy, setWishlistBusy] = useState(false);

  const path = getBookPath(book);
  const authorLabel = joinAuthors(book.authors, t('common.unknownAuthor'));
  const primaryAuthorName =
    Array.isArray(book.authors) && book.authors[0]?.name ? book.authors[0].name : null;
  const isbn = displayIsbn(book);

  const formatKey = String(book.format || '').toUpperCase();
  const formatBadge = book.format
    ? KNOWN_FORMATS.has(formatKey)
      ? t(`format.short.${formatKey}`)
      : formatCompactBadge(book.format)
    : '';

  function redirectGuestToAuth() {
    showToast({
      message: t('toast.signInRequired'),
      variant: 'info',
    });
    navigate('/auth', { state: { from: `${location.pathname}${location.search}` } });
  }

  function handleQuickPreview(event) {
    event.preventDefault();
    event.stopPropagation();
    openQuickPreview(book);
  }

  async function handleQuickAdd(event) {
    event.preventDefault();
    event.stopPropagation();

    if (!book.inStock || adding || book.id === undefined || book.id === null) return;

    setAdding(true);
    try {
      await addItem(book.id, 1, book);
      showToast({
        message: t('toast.addedToCart'),
        variant: 'success',
        actionLabel: t('toast.viewBasket'),
        actionTo: '/cart',
      });
    } catch (err) {
      showToast({
        message: err.message || t('cart.updateError'),
        variant: 'error',
      });
    } finally {
      setAdding(false);
    }
  }

  async function handleToggleWishlist(event) {
    event.preventDefault();
    event.stopPropagation();

    if (!isAuthenticated || !token) {
      redirectGuestToAuth();
      return;
    }
    if (wishlistBusy || book.id === undefined || book.id === null) return;

    setWishlistBusy(true);
    try {
      if (saved) {
        await removeFromWishlist(token, book.id);
        setSaved(false);
        showToast({
          message: t('toast.removedFromWishlist'),
          variant: 'info',
        });
      } else {
        await addToWishlist(token, book.id);
        setSaved(true);
        showToast({
          message: t('toast.savedToWishlist'),
          variant: 'success',
        });
      }
    } catch (err) {
      if (!saved && err.status === 409) {
        setSaved(true);
        showToast({
          message: t('toast.savedToWishlist'),
          variant: 'success',
        });
      } else {
        showToast({
          message: err.message || t('common.somethingWentWrong'),
          variant: 'error',
        });
      }
    } finally {
      setWishlistBusy(false);
    }
  }

  return (
    <article className="book-card-lift group bg-surface border border-outline-variant rounded-lg p-3 flex flex-col justify-between gap-2.5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md h-full">
      <div className="flex flex-col gap-2.5">
        {/* Book Cover with paired top-start badges + floating circular Quick Preview & Heart */}
        <div className="relative aspect-[3/4] rounded bg-surface-container overflow-hidden">
          <Link
            to={path}
            className="block w-full h-full transition-transform duration-200 group-hover:scale-[1.03]"
            aria-label={t('bookCard.viewAria', { title: book.title })}
          >
            <BookCover
              src={book.coverImageUrl}
              alt={t('bookCard.coverAlt', { title: book.title })}
              title={book.title}
              author={authorLabel}
              language={book.language}
              className="w-full h-full object-cover"
            />
          </Link>

          {/* Paired compact EN + PB badges matching Stitch HomeV2.png */}
          <div className="pointer-events-none absolute top-2 start-2 flex items-center gap-1">
            {book.language && (
              <span className="px-1.5 py-0.5 rounded bg-on-surface text-surface text-[11px] font-bold leading-none">
                {book.language}
              </span>
            )}
            {formatBadge && (
              <span className="px-1.5 py-0.5 rounded bg-white/95 border border-outline-variant text-on-surface text-[11px] font-semibold leading-none">
                {formatBadge}
              </span>
            )}
          </div>

          {/* Floating circular Quick Preview button top-end */}
          <button
            type="button"
            onClick={handleQuickPreview}
            aria-label={t('quickPreview.trigger')}
            title={t('quickPreview.trigger')}
            className="absolute top-2 end-2 w-8 h-8 rounded-full bg-white/95 border border-outline-variant/60 text-on-surface hover:text-primary hover:border-primary shadow-md inline-flex items-center justify-center opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-all duration-150"
          >
            <Eye className="w-4 h-4" aria-hidden="true" />
          </button>

          {/* Floating circular white Heart button bottom-end */}
          <button
            type="button"
            onClick={handleToggleWishlist}
            disabled={wishlistBusy}
            aria-pressed={saved}
            aria-label={saved ? t('bookCard.savedWishlist') : t('bookCard.saveWishlist')}
            className={`absolute bottom-2 end-2 w-8 h-8 rounded-full shadow-md border inline-flex items-center justify-center transition-colors duration-120 ${
              saved
                ? 'bg-primary-container border-primary text-primary'
                : 'bg-white border-outline-variant/60 text-on-surface hover:text-primary hover:border-primary'
            }`}
          >
            <Heart
              className={`w-4 h-4 ${saved ? 'fill-current' : ''}`}
              aria-hidden="true"
            />
          </button>

          {/* Hover Quick Add-to-Cart pill */}
          <button
            type="button"
            onClick={handleQuickAdd}
            disabled={!book.inStock || adding}
            aria-busy={adding}
            className="absolute bottom-2 start-2 h-8 px-2.5 rounded-full bg-primary hover:bg-primary-hover disabled:bg-on-surface/50 disabled:cursor-not-allowed text-white text-[11px] font-semibold shadow-md inline-flex items-center gap-1 opacity-100 sm:opacity-0 sm:translate-y-1 sm:group-hover:opacity-100 sm:group-hover:translate-y-0 sm:group-focus-within:opacity-100 sm:group-focus-within:translate-y-0 transition-all duration-150"
          >
            {adding ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
            ) : (
              <ShoppingCart className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{t('bookCard.quickAdd')}</span>
          </button>
        </div>

        {/* Metadata matching HomeV2.png: ISBN -> Title -> Author */}
        <div className="flex flex-col gap-0.5">
          <p className="text-[11px] text-on-surface-variant tabular-nums truncate" dir="ltr">
            {isbn ? `${t('common.isbn')}: ${isbn}` : t('common.isbnUnavailable')}
          </p>
          <Link
            to={path}
            className="text-body-md font-semibold text-on-surface hover:text-primary transition-colors duration-120 line-clamp-2 leading-snug"
          >
            {book.title}
          </Link>
          {primaryAuthorName ? (
            <Link
              to={`/catalog?author=${encodeURIComponent(primaryAuthorName)}`}
              aria-label={t('bookCard.viewAuthor', { author: authorLabel })}
              className="text-label-sm text-on-surface-variant hover:text-primary hover:underline line-clamp-1 transition-colors duration-120 self-start"
            >
              {authorLabel}
            </Link>
          ) : (
            <p className="text-label-sm text-on-surface-variant line-clamp-1">
              {authorLabel}
            </p>
          )}
        </div>
      </div>

      {/* Bottom row: MAD price + emerald dot In Stock */}
      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-outline-variant/60">
        <span className="text-label-lg text-on-surface tabular-nums font-bold" dir="ltr">
          {formatMad(book.priceMad)}
        </span>
        {book.inStock ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-secondary shrink-0">
            <span
              className="w-1.5 h-1.5 rounded-full bg-secondary"
              aria-hidden="true"
            />
            <span>{t('common.inStock')}</span>
          </span>
        ) : (
          <span className="text-[11px] font-medium text-on-surface-variant shrink-0">
            {t('common.outOfStock')}
          </span>
        )}
      </div>
    </article>
  );
}
