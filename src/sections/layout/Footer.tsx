import { GitHubMark } from "@/components/icons";
import { BRAND_NAME, SOURCE_URL, UPSTREAM_URL } from "@/constants";
import Image from "next/image";

/**
 * Keeps the two things the licence asks for in plain sight on every page:
 *  - the source offer (AGPL-3.0, section 13): the GitHub link below is the source link;
 *  - the attribution notice: who the code was forked from.
 * Do not remove either without replacing it.
 */
export default function Footer() {
  const external = { target: "_blank", rel: "noopener noreferrer" } as const;

  return (
    <footer className="mt-12 border-t border-base-300 bg-base-100 px-4 py-4 lg:px-6">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm text-base-content/70 sm:justify-between">
        <span className="flex items-center gap-2 font-display font-extrabold text-base-content">
          <Image src="/logo.svg" alt="" width={20} height={20} />
          {BRAND_NAME}
        </span>
        <span>Free and open source under the AGPL-3.0.</span>
        <nav aria-label="Project" className="flex items-center gap-5">
          <a
            href={SOURCE_URL}
            aria-label={`${BRAND_NAME} source code on GitHub`}
            {...external}
            className="inline-flex items-center gap-1.5 hover:text-accent"
          >
            <GitHubMark className="size-4" />
            GitHub
          </a>
          <a
            href={`${SOURCE_URL}/blob/main/LICENSE`}
            {...external}
            className="hover:text-accent"
          >
            Licence
          </a>
        </nav>
        <span>
          Based on{" "}
          <a href={UPSTREAM_URL} {...external} className="underline">
            Chesskit
          </a>{" "}
          by GuillaumeSD.
        </span>
      </div>
    </footer>
  );
}
