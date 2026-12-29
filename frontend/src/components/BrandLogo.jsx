export default function BrandLogo({ compact = false }) {
  return (
    <span
      dir="ltr"
      className={`inline-flex items-center select-none font-display font-bold tracking-tight ${
        compact ? 'text-[17px]' : 'text-[21px]'
      }`}
      aria-label="LivreMoi.ma"
    >
      <span
        className={`inline-flex items-center bg-primary text-on-primary rounded-l px-2 ${
          compact ? 'py-0.5' : 'py-1'
        } leading-none`}
      >
        LIVRE
      </span>
      <span
        className={`inline-flex items-center bg-on-surface text-surface rounded-r px-2 ${
          compact ? 'py-0.5' : 'py-1'
        } leading-none`}
      >
        MOI
      </span>
      <span
        className={`ml-0.5 font-semibold text-primary leading-none ${
          compact ? 'text-[12px]' : 'text-[13px]'
        } self-end mb-0.5`}
      >
        .ma
      </span>
    </span>
  );
}
