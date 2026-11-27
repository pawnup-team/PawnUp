import { AppIcon } from "@/components/icons";
import { BottomNavigation, BottomNavigationAction, Paper } from "@mui/material";
import NextLink from "next/link";
import { useRouter } from "next/router";
import { NAV_ITEMS, activeIndex } from "./navItems";

/** Height reserved at the bottom of the page so content never hides behind the tab bar. */
export const BOTTOM_NAV_HEIGHT = 64;

/**
 * Phone navigation: five destinations in a tab bar at the bottom of the screen, where the
 * thumb rests. Hidden from the `sm` breakpoint up (the top bar carries the links there).
 */
export default function BottomNav() {
  const { pathname } = useRouter();
  const active = activeIndex(pathname);

  return (
    <Paper
      component="nav"
      aria-label="Primary"
      square
      elevation={0}
      sx={{
        display: { xs: "block", sm: "none" },
        position: "fixed",
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: (theme) => theme.zIndex.appBar,
        borderTop: 1,
        borderColor: "divider",
        paddingBottom: "env(safe-area-inset-bottom)",
      }}
    >
      <BottomNavigation
        showLabels
        value={active === -1 ? false : active}
        sx={{ height: BOTTOM_NAV_HEIGHT, bgcolor: "transparent" }}
      >
        {NAV_ITEMS.map(({ label, href, icon }) => (
          <BottomNavigationAction
            key={href}
            component={NextLink}
            href={href}
            label={label}
            icon={<AppIcon name={icon} />}
            sx={{
              minWidth: 0,
              px: 0.5,
              color: "text.secondary",
              "&.Mui-selected": { color: "primary.main" },
              "& .MuiBottomNavigationAction-label": {
                fontSize: "0.75rem",
                fontWeight: 650,
                "&.Mui-selected": { fontSize: "0.75rem" },
              },
            }}
          />
        ))}
      </BottomNavigation>
    </Paper>
  );
}
