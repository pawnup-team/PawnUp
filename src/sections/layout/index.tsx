import BackdropArt from "@/components/BackdropArt";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { useServerAwake } from "@/hooks/useServerAwake";
import { useSessionExpiry } from "@/hooks/useSessionExpiry";
import { THEME_STORAGE_KEY } from "@/theme/tokens";
import { PropsWithChildren, useEffect } from "react";
import BottomNav, { BOTTOM_NAV_HEIGHT } from "./BottomNav";
import Footer from "./Footer";
import NavBar from "./NavBar";

export default function Layout({ children }: PropsWithChildren) {
  const serverAwake = useServerAwake();
  useSessionExpiry();
  // Two themes, Light and Dark, and no third: the first visit is Light, never the operating
  // system's setting. The choice is stored under THEME_STORAGE_KEY; app/layout.tsx reads
  // the same key before first paint so the page never flashes the other theme.
  const [isDarkMode, setDarkMode] = useLocalStorage(THEME_STORAGE_KEY, false);

  useEffect(() => {
    if (isDarkMode !== null)
      document.documentElement.dataset.theme = isDarkMode
        ? "pawnup-dark"
        : "pawnup-light";
  }, [isDarkMode]);

  // render on the server too: the page content must be in the HTML for crawlers
  const dark = isDarkMode ?? false;

  return (
    <>
      <BackdropArt />
      <a
        href="#main"
        className="btn btn-primary btn-sm absolute -top-16 left-2 z-50 focus:top-2"
      >
        Skip to content
      </a>
      <div className="flex min-h-dvh flex-col">
        <NavBar darkMode={dark} switchDarkMode={() => setDarkMode(!dark)} />
        {!serverAwake && (
          <div
            role="status"
            className="alert alert-soft alert-info justify-center rounded-none"
          >
            Waking the server. The free host sleeps when idle and can take up to
            a minute to start. Analysis and playing the computer work in the
            meantime.
          </div>
        )}
        <main
          id="main"
          className="min-w-0 flex-1 px-4 py-4 sm:px-6 sm:py-6 lg:px-8"
        >
          {children}
        </main>
        <Footer />
        <div
          className="md:hidden"
          style={{
            height: `calc(${BOTTOM_NAV_HEIGHT}px + env(safe-area-inset-bottom))`,
          }}
        />
      </div>
      <BottomNav />
    </>
  );
}
