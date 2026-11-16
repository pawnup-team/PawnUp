import { AppIcon } from "@/components/icons";
import { SOURCE_URL } from "@/constants";
import { useSession } from "@/hooks/useSession";
import {
  Avatar,
  Button,
  Divider,
  IconButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Typography,
} from "@mui/material";
import NextLink from "next/link";
import { useRouter } from "next/router";
import { useState } from "react";

/** Log in, or the signed-in User / Guest with log out. Compact on phones. */
export default function AccountMenu() {
  const { session, ready, signOut } = useSession();
  const router = useRouter();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const close = () => setAnchor(null);

  if (!ready) return null;

  if (!session) {
    return (
      <Button
        component={NextLink}
        href="/login"
        variant="outlined"
        size="small"
      >
        Log in
      </Button>
    );
  }

  const { username, is_guest: isGuest } = session.participant;
  const name = isGuest ? "Guest" : (username ?? "Account");

  return (
    <>
      <IconButton
        onClick={(e) => setAnchor(e.currentTarget)}
        aria-label={`Account menu, ${name}`}
        aria-haspopup="menu"
        aria-expanded={anchor !== null}
        sx={{ gap: 1, px: { xs: 0.5, sm: 1 } }}
      >
        <Avatar
          sx={{
            width: 28,
            height: 28,
            fontSize: "0.9rem",
            fontWeight: 700,
            bgcolor: "secondary.main",
            color: "text.primary",
            border: 1,
            borderColor: "divider",
          }}
        >
          {name[0].toUpperCase()}
        </Avatar>
        <Typography
          component="span"
          variant="subtitle2"
          sx={{ display: { xs: "none", sm: "inline" } }}
        >
          {name}
        </Typography>
      </IconButton>
      <Menu anchorEl={anchor} open={anchor !== null} onClose={close}>
        <MenuItem disabled sx={{ opacity: "1 !important" }}>
          <ListItemText
            primary={name}
            secondary={isGuest ? "Casual games only" : "Signed in"}
          />
        </MenuItem>
        <Divider />
        <MenuItem
          component="a"
          href={SOURCE_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={close}
          sx={{ display: { sm: "none" } }}
        >
          <ListItemIcon>
            <AppIcon name="code" fontSize="small" />
          </ListItemIcon>
          <ListItemText primary="Source code" />
        </MenuItem>
        <MenuItem
          onClick={() => {
            close();
            signOut();
            router.push("/");
          }}
        >
          <ListItemIcon>
            <AppIcon name="logout" fontSize="small" />
          </ListItemIcon>
          <ListItemText primary="Log out" />
        </MenuItem>
      </Menu>
    </>
  );
}
