import { OG_SIZE, OG_TYPE, ogImage } from "@/lib/ogImage";

export const alt = "Play chess online";
export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const dynamic = "force-static";

export default function Image() {
  return ogImage(
    "Play chess online.",
    "Bullet, blitz, rapid and classical. Guests welcome."
  );
}
