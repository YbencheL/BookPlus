import { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';

export default function BookCover({
  src,
  alt,
  title,
  author,
  language,
  className = 'w-full h-full object-cover',
  placeholderCompact = false,
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={alt || title || 'Book cover'}
        className={`${className} shadow-sm ring-1 ring-black/5`}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <div
      className={`w-full h-full bg-surface-container border border-outline-variant text-on-surface-variant flex flex-col items-center justify-center text-center overflow-hidden ${
        placeholderCompact ? 'p-2.5 gap-1.5' : 'p-4 gap-2.5'
      }`}
      role="img"
      aria-label={alt || title || 'Book cover placeholder'}
    >
      <span
        className={`rounded-full bg-surface border border-outline-variant flex items-center justify-center shrink-0 ${
          placeholderCompact ? 'w-7 h-7' : 'w-10 h-10'
        }`}
        aria-hidden="true"
      >
        <BookOpen
          className={
            placeholderCompact
              ? 'w-3.5 h-3.5 text-on-surface-variant/70'
              : 'w-5 h-5 text-on-surface-variant/70'
          }
        />
      </span>

      <div className="flex flex-col gap-0.5 max-w-full min-w-0">
        <p
          className={`font-medium text-on-surface/75 leading-snug line-clamp-3 break-words ${
            placeholderCompact ? 'text-[11px]' : 'text-[13px]'
          }`}
        >
          {title || 'Untitled Edition'}
        </p>
        {!placeholderCompact && author && (
          <p className="text-[11px] text-on-surface-variant/80 line-clamp-1 break-words">
            {author}
          </p>
        )}
      </div>
    </div>
  );
}
