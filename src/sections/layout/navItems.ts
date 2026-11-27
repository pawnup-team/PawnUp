import type { IconName } from "@/components/icons";

export interface NavItem {
  label: string;
  href: string;
  icon: IconName;
}

/** The primary destinations, in the order they appear in the top bar and the tab bar. */
export const NAV_ITEMS: NavItem[] = [
  { label: "Play", href: "/lobby", icon: "play" },
  { label: "Computer", href: "/computer", icon: "computer" },
  { label: "Analysis", href: "/analysis", icon: "analysis" },
  { label: "Database", href: "/database", icon: "database" },
  { label: "Leaderboard", href: "/leaderboard", icon: "leaderboard" },
];

/** Index of the item the current route belongs to, or -1 (landing, login, ...). */
export const activeIndex = (pathname: string): number =>
  NAV_ITEMS.findIndex(
    ({ href }) => pathname === href || pathname.startsWith(`${href}/`)
  );
