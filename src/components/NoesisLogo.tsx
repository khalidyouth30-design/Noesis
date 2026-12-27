interface NoesisLogoProps {
  size?: number;
  showWordmark?: boolean;
  className?: string;
}

export function NoesisLogo({ size = 28, showWordmark = true, className = '' }: NoesisLogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 shrink-0 ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Outer architectural faceted hexagon frame */}
        <path
          d="M18 2.5L31.4234 10.25V25.75L18 33.5L4.57661 25.75V10.25L18 2.5Z"
          className="fill-[var(--text-primary)]"
        />
        {/* Inner optical prism fold — left hemisphere */}
        <path
          d="M18 7.6L10.3 12.1V22.9L16.3 26.4V15.5L18 14.5V7.6Z"
          className="fill-[var(--bg-surface)]"
        />
        {/* Inner optical prism fold — right hemisphere */}
        <path
          d="M18 7.6L25.7 12.1V22.9L19.7 26.4V15.5L18 14.5V7.6Z"
          className="fill-[var(--accent)]"
        />
        {/* Precision neural bridge node */}
        <path
          d="M18 12.4L20.5 13.85V16.75L18 18.2L15.5 16.75V13.85L18 12.4Z"
          className="fill-[var(--bg-surface)]"
        />
      </svg>
      {showWordmark && (
        <span className="font-display text-[1.15rem] font-semibold tracking-[-0.025em] text-[var(--text-primary)] whitespace-nowrap">
          Noesis
        </span>
      )}
    </span>
  );
}
