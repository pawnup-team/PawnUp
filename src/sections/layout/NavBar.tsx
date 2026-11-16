import { AppIcon } from "@/components/icons";
import { BRAND_NAME, SOURCE_URL } from "@/constants";
import { Box, Button, IconButton, Toolbar, Tooltip } from "@mui/material";
import AppBar from "@mui/material/AppBar";
import Image from "next/image";
import NextLink from "next/link";
import { useRouter } from "next/router";
import AccountMenu from "./AccountMenu";
import { NAV_ITEMS, activeIndex } from "./navItems";

interface Props {
  darkMode: boolean;
  switchDarkMode: () => void;
}

/**
 * Top bar. Desktop: logo, the four destinations, Source, theme, account.
 * Phones: logo, theme, account only; the destinations live in the bottom tab bar (BottomNav).
 */
export default function NavBar({ darkMode, switchDarkMode }: Props) {
  const { pathname } = useRouter();
  const active = activeIndex(pathname);

  return (
    <AppBar position="sticky" component="header">
      <Toolbar sx={{ gap: { xs: 1, sm: 2 }, minHeight: { xs: 56, sm: 64 } }}>
        <Box
          component={NextLink}
          href="/"
          aria-label={`${BRAND_NAME} home`}
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1.25,
            color: "text.primary",
            textDecoration: "none",
            borderRadius: 1,
          }}
        >
          <Image src="/logo.svg" alt="" width={32} height={32} priority />
          <Box
            component="span"
            sx={{
              fontFamily: "Archivo Variable, system-ui, sans-serif",
              fontWeight: 800,
              fontSize: "1.25rem",
              letterSpacing: "-0.02em",
            }}
          >
            {BRAND_NAME}
          </Box>
        </Box>

        <Box
          component="nav"
          aria-label="Primary"
          sx={{ display: { xs: "none", sm: "flex" }, gap: 0.5, ml: 2 }}
        >
          {NAV_ITEMS.map(({ label, href }, index) => (
            <Button
              key={href}
              component={NextLink}
              href={href}
              color="inherit"
              aria-current={index === active ? "page" : undefined}
              sx={{
                px: 1.5,
                color: index === active ? "text.primary" : "text.secondary",
                position: "relative",
                "&::after": {
                  content: '""',
                  position: "absolute",
                  left: 12,
                  right: 12,
                  bottom: 2,
                  height: 3,
                  borderRadius: 2,
                  backgroundColor: "primary.main",
                  transform: index === active ? "scaleX(1)" : "scaleX(0)",
                  transition: "transform 160ms ease-out",
                },
                "&:hover": { color: "text.primary" },
              }}
            >
              {label}
            </Button>
          ))}
        </Box>

        <Box sx={{ flex: 1 }} />

        <Button
          href={SOURCE_URL}
          target="_blank"
          rel="noopener noreferrer"
          color="inherit"
          size="small"
          startIcon={<AppIcon name="code" fontSize="small" />}
          sx={{
            display: { xs: "none", sm: "inline-flex" },
            color: "text.secondary",
          }}
        >
          Source
        </Button>

        <Tooltip
          title={darkMode ? "Switch to light mode" : "Switch to dark mode"}
        >
          <IconButton
            onClick={switchDarkMode}
            color="inherit"
            aria-label={
              darkMode ? "Switch to light mode" : "Switch to dark mode"
            }
          >
            <AppIcon name={darkMode ? "sun" : "moon"} />
          </IconButton>
        </Tooltip>

        <AccountMenu />
      </Toolbar>
    </AppBar>
  );
}
