import { OG_SIZE, OG_TYPE, ogImage } from "@/lib/ogImage";

export const alt = "Chess leaderboard";
export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const dynamic = "force-static";

export default function Image() {
  return ogImage(
    "Climb the leaderboard.",
    "The top rated players in every category."
  );
}
