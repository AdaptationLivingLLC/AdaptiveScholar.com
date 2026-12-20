/** Inline Adaptive AI "A" mark with the red gradient (used in popup, side panel, and in-page panel). */
export function logoSvg(size = 28): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="as-a-red" x1="11" y1="9" x2="53" y2="58" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#ff8080"/>
      <stop offset="0.45" stop-color="#bf0a30"/>
      <stop offset="1" stop-color="#7f1d1d"/>
    </linearGradient>
    <radialGradient id="as-bg" cx="0.5" cy="0.32" r="0.8">
      <stop offset="0" stop-color="#0e2a4c"/>
      <stop offset="1" stop-color="#06172e"/>
    </radialGradient>
  </defs>
  <rect x="1" y="1" width="62" height="62" rx="16" fill="url(#as-bg)"/>
  <circle cx="32" cy="32" r="27" fill="none" stroke="#22d3ee" stroke-opacity="0.38" stroke-width="1.4"/>
  <path d="M15.5 48.5 L27 18.5 Q29.5 12.5 32 12.5 Q34.5 12.5 37 18.5 L48.5 48.5" fill="none" stroke="url(#as-a-red)" stroke-width="8.2" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M21.5 42 Q32 33 42.5 42" fill="none" stroke="url(#as-a-red)" stroke-width="7.2" stroke-linecap="round"/>
</svg>`;
}
