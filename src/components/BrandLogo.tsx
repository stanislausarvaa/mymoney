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
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="64" height="64" rx="16" fill="var(--color-brand)" />
        {/* Top card / bill peeking out */}
        <path
          d="M18 22.5C18 19.4624 20.4624 17 23.5 17H42.5C45.5376 17 48 19.4624 48 22.5V25H18V22.5Z"
          fill="#4EA885"
        />
        {/* Main wallet body */}
        <rect
          x="14"
          y="22"
          width="36"
          height="26"
          rx="6"
          fill="var(--text-inverse)"
        />
        {/* Clasp recess */}
        <path
          d="M38 30H50V40H38C35.2386 40 33 37.7614 33 35C33 32.2386 35.2386 30 38 30Z"
          fill="var(--color-brand)"
        />
        {/* Editorial terracotta clasp coin */}
        <circle cx="38.5" cy="35" r="2.8" fill="var(--color-expense)" />
      </svg>
      {showWordmark && (
        <span className="font-serif text-2xl font-medium tracking-tight text-[var(--text-primary)]">
          KasKu
        </span>
      )}
    </span>
  );
}
