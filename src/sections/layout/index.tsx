import { useLocalStorage } from "@/hooks/useLocalStorage";
import { useServerAwake } from "@/hooks/useServerAwake";
import { useSessionExpiry } from "@/hooks/useSessionExpiry";
import { createAppTheme } from "@/theme";
import { Alert, Box, CssBaseline, ThemeProvider } from "@mui/material";
import { PropsWithChildren, useMemo } from "react";
import BottomNav, { BOTTOM_NAV_HEIGHT } from "./BottomNav";
import Footer from "./Footer";
import NavBar from "./NavBar";

const prefersDark = (): boolean =>
  typeof window === "undefined" || !window.matchMedia
    ? true
    : !window.matchMedia("(prefers-color-scheme: light)").matches;

export default function Layout({ children }: PropsWithChildren) {
  const serverAwake = useServerAwake();
  useSessionExpiry();
  // First visit: follow the system setting, and fall back to dark (chess is often played at
  // night, on phones). After the first toggle the stored choice wins.
  const [isDarkMode, setDarkMode] = useLocalStorage(
    "useDarkMode",
    prefersDark()
  );

  const theme = useMemo(
    () => createAppTheme(isDarkMode ? "dark" : "light"),
    [isDarkMode]
  );

  if (isDarkMode === null) return null;

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box
        component="a"
        href="#main"
        sx={{
          position: "absolute",
          left: 8,
          top: -64,
          zIndex: (t) => t.zIndex.tooltip,
          px: 2,
          py: 1,
          borderRadius: 1,
          bgcolor: "primary.main",
          color: "primary.contrastText",
          fontWeight: 650,
          "&:focus": { top: 8 },
        }}
      >
        Skip to content
      </Box>
      <Box
        sx={{ minHeight: "100dvh", display: "flex", flexDirection: "column" }}
      >
        <NavBar
          darkMode={isDarkMode}
          switchDarkMode={() => setDarkMode((val) => !val)}
        />
        {!serverAwake && (
          <Alert
            severity="info"
            variant="outlined"
            sx={{
              borderRadius: 0,
              border: 0,
              borderBottom: 1,
              borderColor: "divider",
            }}
          >
            Waking the server. The free host sleeps when idle and can take up to
            a minute to start. Analysis and playing the computer work in the
            meantime.
          </Alert>
        )}
        <Box
          component="main"
          id="main"
          sx={{ flex: 1, px: { xs: 2, sm: 3, lg: 4 }, py: { xs: 2, sm: 3 } }}
        >
          {children}
        </Box>
        <Footer />
        <Box
          sx={{
            display: { xs: "block", sm: "none" },
            height: `calc(${BOTTOM_NAV_HEIGHT}px + env(safe-area-inset-bottom))`,
          }}
        />
      </Box>
      <BottomNav />
    </ThemeProvider>
  );
}
