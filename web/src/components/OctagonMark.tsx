export function OctagonMark({ size = 30 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <polygon
        points="11,2 25,2 34,11 34,25 25,34 11,34 2,25 2,11"
        stroke="var(--color-ink)"
        strokeWidth="2.2"
        strokeLinejoin="miter"
      />
      <line
        x1="10.5"
        y1="11.5"
        x2="24.5"
        y2="23.5"
        stroke="var(--color-accent)"
        strokeWidth="2.4"
        strokeLinecap="square"
      />
      <polyline
        points="19.5,24.5 25.5,24.5 24.5,18.5"
        stroke="var(--color-accent)"
        strokeWidth="2.2"
        strokeLinejoin="miter"
        strokeLinecap="square"
      />
      <circle cx="10.5" cy="11.5" r="2.7" fill="var(--color-ink)" />
      <circle cx="25.5" cy="24.5" r="2.2" fill="var(--color-sub)" />
    </svg>
  );
}
