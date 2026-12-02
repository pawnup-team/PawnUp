import { OG_SIZE, OG_TYPE, ogImage } from "@/lib/ogImage";

export const alt = "Play chess against the computer";
export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const dynamic = "force-static";

export default function Image() {
  return ogImage("Play Stockfish.", "Any strength, 1320 to 3190 Elo.");
}
