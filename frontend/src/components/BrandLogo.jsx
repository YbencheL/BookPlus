export default function BrandLogo({ compact = false, dark = false }) {
  return (
    <span
      dir="ltr"
      className={`inline-flex items-center select-none font-display font-bold tracking-tight ${
        compact ? 'text-[17px]' : 'text-[21px]'
      }`}
      aria-label="Books & Me"
    >
      <span
        className={`inline-flex items-center bg-primary text-on-primary rounded px-2 ${
          compact ? 'py-0.5' : 'py-1'
        } leading-none`}
      >
        BOOKS
      </span>
      <span
        className={`inline-flex items-center px-1.5 font-serif italic font-normal leading-none ${
          dark ? 'text-primary-container' : 'text-primary'
        } ${compact ? 'text-[21px]' : 'text-[26px]'}`}
        style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
      >
        &amp;
      </span>
      <span
        className={`inline-flex items-center leading-none ${
          dark ? 'text-white' : 'text-on-surface'
        }`}
      >
        ME
      </span>
    </span>
  );
}
