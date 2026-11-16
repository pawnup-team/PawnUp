import { SvgIcon, SvgIconProps } from "@mui/material";

/**
 * PawnUp's own icon set: 24px grid, 2px round strokes, one style. Inline SVG, so the app shell
 * needs no icon font or network request. Add new icons here, in the same stroke style.
 */
const bodies = {
  play: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M10 8.5l6 3.5-6 3.5z" />
    </>
  ),
  computer: (
    <>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16v4" />
    </>
  ),
  analysis: <path d="M5 20v-6M11 20V6M17 20v-9M3 20h18" />,
  database: (
    <>
      <ellipse cx="12" cy="6" rx="8" ry="3" />
      <path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  ),
  moon: <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z" />,
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 3.6-6 8-6s8 2 8 6" />
    </>
  ),
  logout: (
    <path d="M9 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M16 8l4 4-4 4M20 12H9" />
  ),
  code: <path d="M8 8l-4 4 4 4M16 8l4 4-4 4M14 5l-4 14" />,
  arrowRight: <path d="M5 12h14M13 6l6 6-6 6" />,
  bolt: <path d="M13 2L5 14h6l-1 8 8-12h-6z" />,
  upload: <path d="M12 16V4M7 9l5-5 5 5M4 20h16" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  guest: (
    <>
      <circle cx="12" cy="9" r="3" />
      <path d="M6 20c0-3 2.7-5 6-5s6 2 6 5" strokeDasharray="2 3" />
    </>
  ),
} as const;

export type IconName = keyof typeof bodies;

export function AppIcon({
  name,
  ...props
}: { name: IconName } & Omit<SvgIconProps, "children">) {
  return (
    <SvgIcon
      {...props}
      sx={{
        fill: "none",
        stroke: "currentColor",
        strokeWidth: 2,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        ...props.sx,
      }}
    >
      {bodies[name]}
    </SvgIcon>
  );
}
