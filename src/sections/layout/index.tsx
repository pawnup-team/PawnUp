import { Alert, CssBaseline, ThemeProvider, createTheme } from "@mui/material";
import { PropsWithChildren, useMemo } from "react";
import NavBar from "./NavBar";
import { red } from "@mui/material/colors";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { MAIN_THEME_COLOR } from "@/constants";
import { useServerAwake } from "@/hooks/useServerAwake";

export default function Layout({ children }: PropsWithChildren) {
  const serverAwake = useServerAwake();
  const [isDarkMode, setDarkMode] = useLocalStorage("useDarkMode", true);

  const theme = useMemo(
    () =>
      createTheme({
        palette: {
          mode: isDarkMode ? "dark" : "light",
          error: {
            main: red[400],
          },
          primary: {
            main: MAIN_THEME_COLOR,
          },
          secondary: {
            main: isDarkMode ? "#424242" : "#ffffff",
          },
        },
      }),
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
