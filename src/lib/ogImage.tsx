import { ImageResponse } from "next/og";
import { BRAND_NAME } from "@/constants";
import { PIECES } from "@/components/BackdropArt";

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_TYPE = "image/png";

const PEACH = "#FF8A3D";
const INK = "#1E1912";
const IVORY = "#FFF9F3";

/** One chess piece silhouette, drawn the way the site's backdrop draws it. */
const piece = (
  kind: keyof typeof PIECES,
  size: number,
  style: Record<string, string | number>
) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 100 100"
    fill={PEACH}
    style={{ position: "absolute", ...style }}
  >
    {PIECES[kind]}
  </svg>
);

/**
 * The share card of a page: ivory, the orange accent, big chess pieces and the page's own
 * headline. Every page uses this, so every shared link looks like the same site.
 */
export function ogImage(title: string, subtitle: string) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: IVORY,
          color: INK,
          position: "relative",
          overflow: "hidden",
        }}
      >
        {piece("knight", 520, { right: -60, top: 40, opacity: 0.22 })}
        {piece("rook", 300, { right: 300, bottom: -70, opacity: 0.14 })}
        {piece("pawn", 200, { right: 60, bottom: 30, opacity: 0.3 })}
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              background: PEACH,
              display: "flex",
            }}
          />
          <div style={{ fontSize: 40, fontWeight: 800 }}>{BRAND_NAME}</div>
        </div>
        <div
          style={{ display: "flex", flexDirection: "column", maxWidth: 800 }}
        >
          <div
            style={{
              fontSize: 84,
              fontWeight: 800,
              lineHeight: 1.02,
              letterSpacing: -2,
            }}
          >
            {title}
          </div>
          <div style={{ fontSize: 34, marginTop: 24, color: "#5F5444" }}>
            {subtitle}
          </div>
        </div>
      </div>
    ),
    OG_SIZE
  );
}
