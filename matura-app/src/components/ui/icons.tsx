// Shared icon primitives — stroke-based SVGs ported from
// `docs/design-reference/icons.jsx` (the canonical handoff set).
//
// All icons:
// - inherit text color via `currentColor` — consumers style via `className` or `color`
// - default to 20×20 with viewBox `0 0 20 20` (or 16×16 for the compact chev/spark/trend
//   icons the handoff defined at 16px); consumers override via `width`/`height` props
// - default `aria-hidden="true"` since they accompany text labels in the handoff; pass
//   `aria-label="…"` + `aria-hidden={false}` when the icon stands alone (e.g. icon-only
//   close buttons).
// - use `strokeLinecap="round"` + `strokeLinejoin="round"` + `fill="none"` to match the
//   handoff's "hand-drawn precise" aesthetic.
//
// Naming: every export is `<Name>Icon`. Handoff short names (`chevR`, `chevD`, `spark`)
// map to the full name (`ChevronRightIcon`, `ChevronDownIcon`, `SparkIcon`). No abbreviated
// exports — the `Icons` record at the bottom of the file is the only place short names live.

import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

// ---------------------------------------------------------------------------
// Nav + shell icons (20×20)
// ---------------------------------------------------------------------------

/** Bar chart — used as the dashboard/home nav tab. Ported from `Icon.chart`. */
export function HomeIcon(props: IconProps) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      {...props}
    >
      <path
        d="M3 17V9M8 17V5M13 17v-6M18 17v-3"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Alias for HomeIcon — explicit bar-chart intent (e.g. stats page, dashboard header). */
export function ChartIcon(props: IconProps) {
  return <HomeIcon {...props} />;
}

/** 2×2 grid — used as the "Baza zadań" nav tab. Ported from `Icon.grid`. */
export function BrowseIcon(props: IconProps) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      {...props}
    >
      <rect
        x="3"
        y="3"
        width="6"
        height="6"
        rx="1"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <rect
        x="11"
        y="3"
        width="6"
        height="6"
        rx="1"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <rect
        x="3"
        y="11"
        width="6"
        height="6"
        rx="1"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <rect
        x="11"
        y="11"
        width="6"
        height="6"
        rx="1"
        stroke="currentColor"
        strokeWidth="1.6"
      />
    </svg>
  );
}

/** Alias for BrowseIcon — explicit grid intent. */
export function GridIcon(props: IconProps) {
  return <BrowseIcon {...props} />;
}

/**
 * Trend-up arrow (16×16) — used as the "Postęp" nav tab and for improvement deltas.
 * Ported from `Icon.trend` (16×16 in the handoff).
 */
export function ProgressIcon(props: IconProps) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      {...props}
    >
      <path
        d="M2 12l4-4 3 3 5-6M10 5h3v3"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Alias for ProgressIcon — explicit trend-up intent. */
export function TrendIcon(props: IconProps) {
  return <ProgressIcon {...props} />;
}

/**
 * User silhouette — used as the "Profil" nav tab.
 * Ported from `Icon.user`.
 */
export function ProfileIcon(props: IconProps) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      {...props}
    >
      <circle
        cx="10"
        cy="7"
        r="3"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M4 17c1-3 3.5-4.5 6-4.5s5 1.5 6 4.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Alias for ProfileIcon — explicit user intent. */
export function UserIcon(props: IconProps) {
  return <ProfileIcon {...props} />;
}

// ---------------------------------------------------------------------------
// Action icons
// ---------------------------------------------------------------------------

/** Horizontal hamburger-style list. Ported from `Icon.list`. */
export function ListIcon(props: IconProps) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      {...props}
    >
      <path
        d="M6 5h10M6 10h10M6 15h10M3 5h.01M3 10h.01M3 15h.01"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Camera body + lens. Ported from `Icon.camera`. */
export function CameraIcon(props: IconProps) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      {...props}
    >
      <path
        d="M4 7h2l1.5-2h5L14 7h2a1.5 1.5 0 011.5 1.5v6A1.5 1.5 0 0116 16H4a1.5 1.5 0 01-1.5-1.5v-6A1.5 1.5 0 014 7z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <circle
        cx="10"
        cy="11"
        r="2.5"
        stroke="currentColor"
        strokeWidth="1.6"
      />
    </svg>
  );
}

/** Magnifying glass. Ported from `Icon.search`. */
export function SearchIcon(props: IconProps) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      {...props}
    >
      <circle
        cx="9"
        cy="9"
        r="5.5"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M13.5 13.5L17 17"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Decreasing-width lines. Ported from `Icon.filter`. */
export function FilterIcon(props: IconProps) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      {...props}
    >
      <path
        d="M3 5h14M6 10h8M9 15h2"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Checkmark for success chips + criterion rows. Ported from `Icon.check`. */
export function CheckIcon(props: IconProps) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      {...props}
    >
      <path
        d="M4 10l4 4 8-9"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Right-facing arrow with shaft. Ported from `Icon.arrow` — used on CTAs. */
export function ArrowRightIcon(props: IconProps) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      {...props}
    >
      <path
        d="M4 10h12M12 6l4 4-4 4"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Left-facing arrow with shaft. Ported from `Icon.back` — back nav. */
export function BackIcon(props: IconProps) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      {...props}
    >
      <path
        d="M16 10H4M8 6l-4 4 4 4"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Right chevron (16×16). Ported from `Icon.chevR`. */
export function ChevronRightIcon(props: IconProps) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      {...props}
    >
      <path
        d="M6 4l4 4-4 4"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Down chevron (16×16). Ported from `Icon.chevD`. */
export function ChevronDownIcon(props: IconProps) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      {...props}
    >
      <path
        d="M4 6l4 4 4-4"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** X close glyph. Ported from `Icon.close`. */
export function CloseIcon(props: IconProps) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      {...props}
    >
      <path
        d="M5 5l10 10M15 5L5 15"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Plus glyph. Ported from `Icon.plus`. */
export function PlusIcon(props: IconProps) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      {...props}
    >
      <path
        d="M10 4v12M4 10h12"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Content / semantic icons
// ---------------------------------------------------------------------------

/**
 * Large sparkle (20×20) — used on the "Na dziś" recommendation chip in home hero.
 * Ported from `Icon.sparkle`. Note: the 14×14 `Icon.spark` is exposed below as
 * `SparkIcon` for use inside small inline chips.
 */
export function SparkleIcon(props: IconProps) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      {...props}
    >
      <path
        d="M10 3l1.5 4L16 8.5 11.5 10 10 14l-1.5-4L4 8.5 8.5 7z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
        fill="currentColor"
        fillOpacity="0.12"
      />
    </svg>
  );
}

/**
 * Small filled sparkle (14×14) — handoff `Icon.spark`. Used inside compact chips.
 * Rendered with solid `currentColor` fill, no stroke.
 */
export function SparkIcon(props: IconProps) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden="true"
      {...props}
    >
      <path
        d="M7 1l1.2 3.5L12 6l-3.8 1.5L7 11 5.8 7.5 2 6l3.8-1.5z"
        fill="currentColor"
      />
    </svg>
  );
}

/** Flame for streaks. Ported from `Icon.fire`. */
export function FireIcon(props: IconProps) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      {...props}
    >
      <path
        d="M10 2c1 3 3 4 3 7a3 3 0 11-6 0c0-1 .5-2 1-2.5C7 9 6 11 6 13a4 4 0 008 0c0-4-2.5-7-4-11z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
        fill="currentColor"
        fillOpacity="0.12"
      />
    </svg>
  );
}

/** Concentric circles with bullseye dot. Ported from `Icon.target`. */
export function TargetIcon(props: IconProps) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      {...props}
    >
      <circle
        cx="10"
        cy="10"
        r="7"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <circle
        cx="10"
        cy="10"
        r="3.5"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <circle cx="10" cy="10" r="1" fill="currentColor" />
    </svg>
  );
}

/** Document with folded corner. Ported from `Icon.pdf`. */
export function PdfIcon(props: IconProps) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      {...props}
    >
      <path
        d="M5 3h7l3 3v11H5V3z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M12 3v3h3"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M7 11h6M7 14h4"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Open book. Ported from `Icon.book`. */
export function BookIcon(props: IconProps) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      {...props}
    >
      <path
        d="M4 4h5a3 3 0 013 3v9a3 3 0 00-3-3H4V4zM16 4h-5a3 3 0 00-3 3v9a3 3 0 013-3h5V4z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Short-name alias map — mirrors the handoff `Icon.*` record. Optional; consumers
// should prefer the named component imports above. Kept for automation + tooling
// that wants to iterate over the icon set by handoff key.
// ---------------------------------------------------------------------------

export const Icons = {
  list: ListIcon,
  camera: CameraIcon,
  chart: ChartIcon,
  user: UserIcon,
  grid: GridIcon,
  search: SearchIcon,
  filter: FilterIcon,
  check: CheckIcon,
  arrow: ArrowRightIcon,
  back: BackIcon,
  chevR: ChevronRightIcon,
  chevD: ChevronDownIcon,
  close: CloseIcon,
  plus: PlusIcon,
  sparkle: SparkleIcon,
  spark: SparkIcon,
  fire: FireIcon,
  target: TargetIcon,
  pdf: PdfIcon,
  book: BookIcon,
  trend: TrendIcon,
} as const;
