import { AppIcon } from "@/components/icons";
import { BRAND_NAME } from "@/constants";
import { useNav } from "@/hooks/useRouter";
import Image from "next/image";
import NextLink from "next/link";
import AccountMenu from "./AccountMenu";
import { NAV_ITEMS, activeIndex } from "./navItems";

interface Props {
  darkMode: boolean;
  switchDarkMode: () => void;
}

/**
 * Top bar. From `md`: logo, the five destinations, theme, account. Below it the destinations do
 * not fit beside the rest, so they live in the bottom tab bar (BottomNav). The theme's label and
 * the account name show only from `lg`, where there is room for them.
 */
export default function NavBar({ darkMode, switchDarkMode }: Props) {
  const { pathname } = useNav();
  const active = activeIndex(pathname);

  return (
    <header className="sticky top-0 z-30 border-b border-base-300 bg-base-100/90 backdrop-blur">
      <div className="mx-auto flex h-14 items-center gap-2 px-4 sm:h-16 sm:gap-4 lg:px-6">
        <NextLink
          href="/"
          aria-label={`${BRAND_NAME} home`}
          className="flex items-center gap-2.5"
        >
          <Image src="/logo.svg" alt="" width={32} height={32} priority />
          <span className="font-display text-lg font-extrabold tracking-tight">
            {BRAND_NAME}
          </span>
        </NextLink>

        <nav
          aria-label="Primary"
          className="ml-2 hidden items-center gap-1 md:flex"
        >
          {NAV_ITEMS.map(({ label, href }, index) => (
            <NextLink
              key={href}
              href={href}
              aria-current={index === active ? "page" : undefined}
              className={`rounded-field px-3 py-2 text-sm font-semibold transition-colors ${
                index === active
                  ? "bg-base-200 text-accent"
                  : "text-base-content/70 hover:text-base-content"
              }`}
            >
              {label}
            </NextLink>
          ))}
        </nav>

        <div className="flex-1" />

        <button
          type="button"
          onClick={switchDarkMode}
          className="btn btn-ghost btn-sm"
          aria-label={
            darkMode ? "Switch to light theme" : "Switch to dark theme"
          }
        >
          <AppIcon name={darkMode ? "sun" : "moon"} className="size-4" />
          <span className="hidden lg:inline">
            {darkMode ? "Light" : "Dark"}
          </span>
        </button>

        <AccountMenu />
      </div>
    </header>
  );
}
