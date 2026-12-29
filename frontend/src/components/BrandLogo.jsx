export default function BrandLogo({ compact = false, dark = false }) {
  return (
    <span
      dir="ltr"
      className={`inline-flex items-center select-none font-display font-bold tracking-tight ${
        compact ? 'text-[17px]' : 'text-[21px]'
      }`}
      aria-label="LivreMoi.ma"
    >
      <span
        className={`inline-flex items-center bg-primary text-on-primary rounded px-2 ${
          compact ? 'py-0.5' : 'py-1'
        } leading-none`}
      >
        LIVRE
      </span>
      <span
        className={`inline-flex items-center pl-1.5 leading-none ${
          dark ? 'text-white' : 'text-on-surface'
        }`}
      >
        MOI
      </span>
      <span
        className={`font-semibold leading-none ${
          dark ? 'text-white/90' : 'text-primary'
        } ${compact ? 'text-[13px]' : 'text-[15px]'}`}
      >
        .ma
      </span>
    </span>
  );
}
