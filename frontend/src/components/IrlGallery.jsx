import { useEffect, useMemo, useState } from 'react';
import { Camera, ChevronLeft, ChevronRight } from 'lucide-react';
import BookCover from './BookCover.jsx';
import { useI18n } from '../context/I18nContext.jsx';

const IMAGE_TYPE_KEYS = {
  FRONT: { short: 'gallery.frontShort', caption: 'gallery.frontCaption' },
  BACK: { short: 'gallery.backShort', caption: 'gallery.backCaption' },
  SPINE: { short: 'gallery.spineShort', caption: 'gallery.spineCaption' },
  INTERIOR: { short: 'gallery.interiorShort', caption: 'gallery.interiorCaption' },
  IRL_PHOTO: { short: 'gallery.irlShort', caption: 'gallery.irlCaption' },
};

export default function IrlGallery({
  images,
  coverImageUrl,
  title,
  author,
  language,
}) {
  const { t, isRtl } = useI18n();

  const slides = useMemo(() => {
    const validImages = Array.isArray(images)
      ? images.filter((img) => Boolean(img?.imageUrl))
      : [];

    if (validImages.length > 0) {
      return validImages.map((img) => {
        const keys = IMAGE_TYPE_KEYS[img.imageType];
        const shortLabel = keys ? t(keys.short) : t('format.bookPhoto');
        const caption = keys ? t(keys.caption) : t('format.bookPhoto');
        return {
          id: img.id ?? img.imageUrl,
          src: img.imageUrl,
          shortLabel,
          caption,
          alt: `${title} — ${shortLabel}`,
        };
      });
    }

    if (coverImageUrl) {
      const shortLabel = t('gallery.frontShort');
      return [
        {
          id: 'cover',
          src: coverImageUrl,
          shortLabel,
          caption: t('gallery.coverCaption'),
          alt: `${title} — ${shortLabel}`,
        },
      ];
    }

    const shortLabel = t('gallery.frontShort');
    return [
      {
        id: 'placeholder',
        src: null,
        shortLabel,
        caption: t('gallery.placeholderCaption'),
        alt: `${title} — ${shortLabel}`,
      },
    ];
  }, [images, coverImageUrl, title, t]);

  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setActiveIndex(0);
  }, [slides]);

  const hasMultiple = slides.length > 1;
  const activeSlide = slides[Math.min(activeIndex, slides.length - 1)];

  function goTo(idx) {
    setActiveIndex((idx + slides.length) % slides.length);
  }

  function handleKeyDown(event) {
    if (!hasMultiple) return;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goTo(isRtl ? activeIndex + 1 : activeIndex - 1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      goTo(isRtl ? activeIndex - 1 : activeIndex + 1);
    }
  }

  return (
    <div
      className="flex flex-col gap-gutter-md"
      tabIndex={hasMultiple ? 0 : undefined}
      onKeyDown={handleKeyDown}
      aria-label={t('gallery.ariaLabel')}
    >
      {/* Main Viewer — Open editorial book stage */}
      <div className="group relative rounded-xl overflow-hidden bg-surface-container/65 px-6 py-8 sm:px-10 sm:py-10">
        <div className="relative aspect-[4/3] max-h-[480px] mx-auto flex items-center justify-center">
          <BookCover
            src={activeSlide.src}
            alt={activeSlide.alt}
            title={title}
            author={author}
            language={language}
            className="max-h-full max-w-full w-auto h-auto object-contain rounded-sm shadow-[0_18px_40px_-16px_rgba(17,17,17,0.35)] transition-transform duration-200 group-hover:scale-[1.02]"
          />

          {hasMultiple && (
            <>
              <button
                type="button"
                onClick={() => goTo(activeIndex - 1)}
                aria-label={t('gallery.prevPhoto')}
                className="absolute start-0 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-surface/90 hover:bg-surface text-on-surface flex items-center justify-center shadow-sm transition-colors duration-120"
              >
                <ChevronLeft className="w-5 h-5 rtl:rotate-180" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => goTo(activeIndex + 1)}
                aria-label={t('gallery.nextPhoto')}
                className="absolute end-0 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-surface/90 hover:bg-surface text-on-surface flex items-center justify-center shadow-sm transition-colors duration-120"
              >
                <ChevronRight className="w-5 h-5 rtl:rotate-180" aria-hidden="true" />
              </button>

              <span
                dir="ltr"
                className="absolute bottom-0 end-0 px-2.5 py-1 rounded-full bg-on-surface/80 text-surface text-label-sm tabular-nums"
              >
                {activeIndex + 1} / {slides.length}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Minimal inline caption */}
      <div className="flex items-center gap-2 px-1 -mt-2 text-on-surface-variant">
        <Camera className="w-4 h-4 text-secondary shrink-0" aria-hidden="true" />
        <span className="text-label-sm">{activeSlide.caption}</span>
      </div>

      {/* Angle-Labeled Thumbnail Strip (hidden cleanly for 1-photo books) */}
      {hasMultiple && (
        <div
          className="grid grid-cols-3 sm:grid-cols-5 gap-gutter-sm"
          role="group"
          aria-label={t('gallery.thumbnailsAria')}
        >
          {slides.map((slide, idx) => {
            const active = idx === activeIndex;
            return (
              <button
                key={slide.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-pressed={active}
                className={`flex flex-col gap-1.5 p-1.5 rounded bg-surface text-start transition-colors duration-120 ${
                  active
                    ? 'border-2 border-primary'
                    : 'border border-outline-variant hover:border-outline'
                }`}
              >
                <div className="w-full aspect-square rounded-sm overflow-hidden bg-surface-container">
                  <BookCover
                    src={slide.src}
                    alt=""
                    title={title}
                    language={language}
                    className="w-full h-full object-cover"
                    placeholderCompact
                  />
                </div>
                <span
                  className={`text-label-sm leading-tight truncate ${
                    active ? 'text-on-surface font-semibold' : 'text-on-surface-variant'
                  }`}
                >
                  {slide.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
