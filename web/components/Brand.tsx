export default function Mark({ size = 30 }: { size?: number }) {
  return (
    <svg className="mark" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="#c9f45c" />
      <g fill="none" stroke="#083d34" strokeWidth="4" strokeLinecap="round">
        <ellipse cx="32" cy="32" rx="22" ry="15" transform="rotate(-24 32 32)" />
        <ellipse cx="32" cy="32" rx="13" ry="8.5" opacity=".7" transform="rotate(-24 32 32)" />
      </g>
      <circle cx="35" cy="29" r="4" fill="#ff6b57" />
    </svg>
  );
}
