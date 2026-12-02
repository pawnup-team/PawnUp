import { OG_SIZE, OG_TYPE, ogImage } from "@/lib/ogImage";

export const alt = "Chess game analysis with Stockfish";
export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const dynamic = "force-static";

export default function Image() {
  return ogImage("Find every blunder.", "Free game analysis with Stockfish.");
}
