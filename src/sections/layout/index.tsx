import { Alert, CssBaseline, ThemeProvider } from "@mui/material";
import { PropsWithChildren, useMemo } from "react";
import NavBar from "./NavBar";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { createAppTheme } from "@/theme";
import { useServerAwake } from "@/hooks/useServerAwake";

const prefersDark = (): boolean =>
  typeof window === "undefined" || !window.matchMedia
    ? true
    : !window.matchMedia("(prefers-color-scheme: light)").matches;

export default function Layout({ children }: PropsWithChildren) {
  const serverAwake = useServerAwake();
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
      <NavBar
        darkMode={isDarkMode}
        switchDarkMode={() => setDarkMode((val) => !val)}
      />
      {!serverAwake && (
        <Alert severity="info" icon={false} sx={{ borderRadius: 0 }}>
          Waking the server. The free host sleeps when idle and can take up to a
          minute to start. Analysis and play vs Stockfish work in the meantime.
        </Alert>
      )}
      <main style={{ margin: "2vh 1vw" }}>{children}</main>
    </ThemeProvider>
  );
}
