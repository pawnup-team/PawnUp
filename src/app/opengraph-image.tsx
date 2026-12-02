import { OG_SIZE, OG_TYPE, ogImage } from "@/lib/ogImage";

export const alt = "PawnUp: play chess online, analyze with Stockfish";
export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const dynamic = "force-static";

export default function Image() {
  return ogImage(
    "Hang a queen. Figure out why.",
    "Free live chess with Stockfish analysis."
  );
}
