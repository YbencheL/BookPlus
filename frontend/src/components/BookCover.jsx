import { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { resolveCoverAccent } from '../lib/format.js';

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
        className={className}
        loading="lazy"
        onError={() => setFailed(true)}
      />
    );
  }

  const accent = resolveCoverAccent(language);

  return (
    <div
      className={`w-full h-full ${accent.bg} ${accent.text} relative flex flex-col justify-between overflow-hidden ${
        placeholderCompact ? 'p-3' : 'p-4'
      }`}
      role="img"
      aria-label={alt || title || 'Book cover placeholder'}
    >
      <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${accent.stripe}`} aria-hidden="true" />
      <div className="pl-1.5 flex items-center justify-between gap-2 opacity-85">
        <BookOpen className={placeholderCompact ? 'w-3.5 h-3.5' : 'w-4 h-4'} aria-hidden="true" />
        <span className="text-[10px] font-semibold tracking-wider uppercase">
          {language || 'BOOK'}
        </span>
      </div>

      <div className="pl-1.5 flex flex-col gap-1 my-auto py-2">
        <p
          className={`font-display font-bold leading-snug line-clamp-3 ${
            placeholderCompact ? 'text-[11px]' : 'text-[14px]'
          }`}
        >
          {title || 'Untitled Edition'}
        </p>
        {!placeholderCompact && author && (
          <p className="text-[11px] opacity-80 line-clamp-2">{author}</p>
        )}
      </div>

      <div className="pl-1.5 text-[10px] tracking-widest uppercase opacity-60">
        LivreMoi.ma
      </div>
    </div>
  );
}
