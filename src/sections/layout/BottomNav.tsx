import { AppIcon } from "@/components/icons";
import { useNav } from "@/hooks/useRouter";
import NextLink from "next/link";
import { NAV_ITEMS, activeIndex } from "./navItems";

/** Height reserved at the bottom of the page so content never hides behind the tab bar. */
export const BOTTOM_NAV_HEIGHT = 64;

/**
 * Phone navigation: five destinations in a tab bar at the bottom of the screen, where the
 * thumb rests. Hidden from the `sm` breakpoint up (the top bar carries the links there).
 */
export default function BottomNav() {
  const { pathname } = useNav();
  const active = activeIndex(pathname);

  return (
    <nav aria-label="Primary" className="dock sm:hidden">
      {NAV_ITEMS.map(({ label, href, icon }, index) => (
        <NextLink
          key={href}
          href={href}
          aria-current={index === active ? "page" : undefined}
          className={index === active ? "dock-active text-accent" : ""}
        >
          <AppIcon name={icon} className="size-5" />
          <span className="dock-label">{label}</span>
        </NextLink>
      ))}
    </nav>
  );
}
