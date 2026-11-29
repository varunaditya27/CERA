/* CERA icon set. 24px grid, 2px square-capped strokes, one accent mark each, drawn from the product's own graphics. */
const base = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'square', strokeLinejoin: 'miter', viewBox: '0 0 24 24', 'aria-hidden': true } as const;
const accent = '#d4f36b';

/* a likely range with its guess marked: the Pick motif */
export const Interval = () => (
  <svg {...base}><path d="M3 7h18M3 17h18" opacity=".35" /><path d="M7 7h8M10 17h10" /><path d="M11 4v6M15 14v6" /><rect x="10" y="6" width="2" height="2" fill={accent} stroke="none" /></svg>
);

/* measured points leaving the diagonal of a perfect guess: the Watch motif */
export const Drift = () => (
  <svg {...base}><path d="M4 20L20 4" strokeDasharray="2 3" opacity=".5" /><path d="M4 20h16M4 20V4" /><rect x="8" y="12" width="3" height="3" fill="currentColor" stroke="none" /><rect x="15" y="14" width="3" height="3" fill={accent} stroke="none" /></svg>
);

/* contour rings with a summit point: the landscape and the brand mark */
export const Contours = () => (
  <svg {...base}><ellipse cx="12" cy="12" rx="9" ry="6" transform="rotate(-24 12 12)" /><ellipse cx="12" cy="12" rx="4.5" ry="2.8" transform="rotate(-24 12 12)" opacity=".6" /><rect x="12" y="10" width="3" height="3" fill={accent} stroke="none" /></svg>
);

/* a locating crosshair over scattered variants: the Explorer */
export const Locate = () => (
  <svg {...base}><path d="M12 3v5M12 16v5M3 12h5M16 12h5" /><rect x="10" y="10" width="4" height="4" fill={accent} stroke="none" /><path d="M5 5h2M18 17h2M17 6h1" opacity=".5" /></svg>
);

/* a spreadsheet with one blank cell: the upload */
export const Sheet = () => (
  <svg {...base}><rect x="3" y="4" width="18" height="16" /><path d="M3 9h18M3 14h18M10 4v16" /><rect x="11" y="15" width="9" height="4" fill={accent} stroke="none" /></svg>
);

export function Rings({ color = '#0c6755' }: { color?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke={color} strokeWidth="3" strokeLinecap="square">
      <ellipse cx="32" cy="32" rx="26" ry="17" transform="rotate(-24 32 32)" />
      <ellipse cx="32" cy="32" rx="17" ry="10.5" opacity=".7" transform="rotate(-24 32 32)" />
      <ellipse cx="32" cy="32" rx="8" ry="4.5" opacity=".5" transform="rotate(-24 32 32)" />
      <rect x="33" y="25" width="6" height="6" fill="#b43e37" stroke="none" />
    </svg>
  );
}
