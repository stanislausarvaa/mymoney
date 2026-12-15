export function BrandLogo({
  size = 32,
  showWordmark = true,
}: {
  size?: number;
  showWordmark?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="36"
          height="36"
          rx="9"
          fill="var(--color-brand)"
        />
        {/* Ledger spine */}
        <path
          d="M11 9.5V26.5"
          stroke="var(--text-inverse)"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        {/* Monogram K arms */}
        <path
          d="M23.5 10.5L13.5 18L24 25.5"
          stroke="var(--text-inverse)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Editorial terracotta bookmark accent */}
        <circle cx="25.5" cy="10.5" r="2.5" fill="var(--color-expense)" />
      </svg>
      {showWordmark && (
        <span className="font-serif text-2xl font-medium tracking-tight text-[var(--text-primary)]">
          KasKu
        </span>
      )}
    </span>
  );
}
