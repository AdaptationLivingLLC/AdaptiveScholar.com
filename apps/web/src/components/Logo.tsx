export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="adaptive-a-red" x1="11" y1="9" x2="53" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ff8080" />
          <stop offset="0.45" stopColor="#bf0a30" />
          <stop offset="1" stopColor="#7f1d1d" />
        </linearGradient>
        <radialGradient id="adaptive-bg" cx="0.5" cy="0.32" r="0.8">
          <stop offset="0" stopColor="#0e2a4c" />
          <stop offset="1" stopColor="#06172e" />
        </radialGradient>
      </defs>
      <rect x="1" y="1" width="62" height="62" rx="16" fill="url(#adaptive-bg)" />
      <circle cx="32" cy="32" r="27" fill="none" stroke="#22d3ee" strokeOpacity="0.38" strokeWidth="1.4" />
      <path
        d="M15.5 48.5 L27 18.5 Q29.5 12.5 32 12.5 Q34.5 12.5 37 18.5 L48.5 48.5"
        fill="none"
        stroke="url(#adaptive-a-red)"
        strokeWidth="8.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M21.5 42 Q32 33 42.5 42"
        fill="none"
        stroke="url(#adaptive-a-red)"
        strokeWidth="7.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Brand({
  subtitle = true,
  productName = "Adaptive Scholar",
  platformName = "Adaptive AI",
  companyName = "Adaptation Living LLC",
}: {
  subtitle?: boolean;
  productName?: string;
  platformName?: string;
  companyName?: string;
}) {
  return (
    <span className="brand">
      <LogoMark />
      <span className="brand-text">
        <span className="brand-name">{productName}</span>
        {subtitle ? (
          <span className="brand-sub">
            by {platformName} — an {companyName} company
          </span>
        ) : null}
      </span>
    </span>
  );
}
