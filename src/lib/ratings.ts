/** How a Rating is written on screen. A "?" marks a Provisional Rating (still settling). */

export const formatRating = (rating: number, provisional: boolean): string =>
  `${Math.round(rating)}${provisional ? "?" : ""}`;

/** "+12", "−8" (a real minus sign) or "±0". */
export const formatDelta = (before: number, after: number): string => {
  const delta = Math.round(after) - Math.round(before);
  if (delta === 0) return "±0";
  return delta > 0 ? `+${delta}` : `−${-delta}`;
};

/** "1500 → 1512 (+12)"; the new Rating carries a "?" while it is Provisional. */
export const formatRatingChange = (
  before: number,
  after: number,
  provisional = false
): string =>
  `${Math.round(before)} → ${formatRating(after, provisional)} (${formatDelta(before, after)})`;
