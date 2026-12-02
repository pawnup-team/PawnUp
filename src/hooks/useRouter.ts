"use client";
import {
  usePathname,
  useRouter as useNextRouter,
  useSearchParams,
} from "next/navigation";
import { useMemo } from "react";

type Url =
  | string
  | { pathname?: string; query?: Record<string, string | number> };
type Options = { scroll?: boolean };

/**
 * Navigation without the query string: pathname, push, replace. Safe anywhere, including the
 * shared layout, because it does not opt the page out of static rendering.
 */
export function useNav() {
  const router = useNextRouter();
  const pathname = usePathname() ?? "/";

  return useMemo(() => {
    const href = (url: Url) => {
      if (typeof url === "string") return url;
      const search = new URLSearchParams(
        Object.entries(url.query ?? {}).map(([k, v]) => [k, String(v)])
      ).toString();
      return (url.pathname ?? pathname) + (search ? `?${search}` : "");
    };
    return {
      pathname,
      push: async (url: Url) => router.push(href(url)),
      // second argument kept for the old (url, as, options) call shape
      replace: async (url: Url, _as?: undefined, options?: Options) =>
        router.replace(href(url), options),
    };
  }, [router, pathname]);
}

/**
 * The Pages-Router-shaped `useRouter` the app was written against: `useNav` plus `query`.
 * Reading the query string needs the client, so a component that calls this must sit inside
 * a <Suspense> boundary (the route's layout.tsx provides one); prefer `useNav` when the query
 * is not needed, so the page stays in the static HTML.
 */
export function useRouter() {
  const nav = useNav();
  const params = useSearchParams();
  const query: Record<string, string> = useMemo(
    () => Object.fromEntries(params ?? []),
    [params]
  );
  return useMemo(
    () => ({
      ...nav,
      query,
      isReady: true, // the app is a static export: the client always has the real URL
    }),
    [nav, query]
  );
}
