// Writes out/sitemap.xml and adds the Sitemap line to out/robots.txt after `next build`.
// Needs NEXT_PUBLIC_SITE_URL (the public address of the site); without it there is nothing
// correct to write, so it says so and leaves the build as it is.
import { appendFileSync, writeFileSync } from "node:fs";

const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
if (!site) {
  console.warn("seo: NEXT_PUBLIC_SITE_URL is not set, no sitemap written.");
  process.exit(0);
}

// only pages worth finding in a search; sign-in and live-game pages are noindex
const paths = ["/", "/lobby", "/computer", "/analysis", "/leaderboard"];
const urls = paths.map((p) => `  <url><loc>${site}${p === "/" ? "" : p}</loc></url>`);
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>
`;
writeFileSync("out/sitemap.xml", xml);
appendFileSync("out/robots.txt", `Sitemap: ${site}/sitemap.xml\n`);
console.log(`seo: sitemap.xml with ${paths.length} URLs for ${site}`);
