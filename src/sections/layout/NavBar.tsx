import AppBar from "@mui/material/AppBar";
import Box from "@mui/material/Box";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import IconButton from "@mui/material/IconButton";
import { useEffect, useState } from "react";
import NavMenu from "./NavMenu";
import { Icon } from "@iconify/react";
import { useRouter } from "next/router";
import NavLink from "@/components/NavLink";
import Image from "next/image";
import { styled } from "@mui/material/styles";
import { BRAND_NAME, SOURCE_URL, UPSTREAM_URL } from "@/constants";
import { useSession } from "@/hooks/useSession";
import Button from "@mui/material/Button";
import Link from "next/link";

interface Props {
  darkMode: boolean;
  switchDarkMode: () => void;
}

// Styled component to make the link look like a button
const StyledIconButtonLink = styled("a")({
  color: "inherit",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  textDecoration: "none", // Remove underline from link
  "&:hover": {
    cursor: "pointer", // Change cursor on hover
  },
});

export default function NavBar({ darkMode, switchDarkMode }: Props) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const router = useRouter();
  const { session, ready, signOut } = useSession();

  useEffect(() => {
    setDrawerOpen(false);
  }, [router.pathname]);

  return (
    <Box sx={{ flexGrow: 1, display: "flex" }}>
      <AppBar
        position="static"
        sx={{
          zIndex: (theme) => theme.zIndex.drawer + 1,
          backgroundColor: darkMode ? "#19191c" : "white",
          color: darkMode ? "white" : "black",
        }}
        enableColorOnDark
      >
        <Toolbar variant="dense">
          <IconButton
            size="large"
            edge="start"
            color="inherit"
            aria-label="menu"
            sx={{ mr: "min(0.5vw, 0.6rem)", padding: 1, my: 1 }}
            onClick={() => setDrawerOpen((val) => !val)}
          >
            <Icon icon="mdi:menu" />
          </IconButton>

          <Image
            src="/logo.svg"
            alt={`${BRAND_NAME} logo`}
            width={32}
            height={32}
          />

          <NavLink href="/">
            <Typography
              variant="h6"
              component="div"
              sx={{
                flexGrow: 1,
                ml: 1,
                fontSize: { xs: "1rem", sm: "1.25rem" },
              }}
            >
              {BRAND_NAME}
            </Typography>
          </NavLink>

          {ready &&
            (session ? (
              <>
                <Typography variant="body2" sx={{ ml: 1 }}>
                  {session.participant.username ?? "Guest"}
                </Typography>
                <Button color="inherit" size="small" onClick={signOut}>
                  Log out
                </Button>
              </>
            ) : (
              <Button
                color="inherit"
                size="small"
                component={Link}
                href="/login"
              >
                Log in
              </Button>
            ))}

          <StyledIconButtonLink
            href={SOURCE_URL}
            target="_blank"
            rel="noopener noreferrer"
            sx={{ fontSize: "0.875rem", ml: 1 }}
          >
            Source
          </StyledIconButtonLink>

          <StyledIconButtonLink
            href={UPSTREAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            title="Based on Chesskit by GuillaumeSD"
            aria-label="Based on Chesskit by GuillaumeSD"
            sx={{ ml: "min(0.6rem, 0.8vw)" }}
          >
            <IconButton color="inherit" component="span">
              <Icon icon="mdi:github" />
            </IconButton>
          </StyledIconButtonLink>

          <IconButton
            sx={{ ml: "min(0.6rem, 0.8vw)" }}
            onClick={switchDarkMode}
            color="inherit"
            edge="end"
          >
            {darkMode ? (
              <Icon icon="mdi:brightness-7" />
            ) : (
              <Icon icon="mdi:brightness-4" />
            )}
          </IconButton>
        </Toolbar>
      </AppBar>
      <NavMenu open={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </Box>
  );
}
