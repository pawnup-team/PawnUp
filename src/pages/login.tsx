import { BRAND_NAME } from "@/constants";
import { PageTitle } from "@/components/pageTitle";
import { useSession } from "@/hooks/useSession";
import {
  ApiError,
  login,
  playAsGuest,
  register,
  TokenResponse,
} from "@/lib/api";
import {
  Alert,
  Box,
  Button,
  Divider,
  Link,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import { safeNext } from "@/lib/challenge";
import NextLink from "next/link";
import { useRouter } from "next/router";
import { SyntheticEvent, useState } from "react";

type Mode = "login" | "register";

export default function LoginPage() {
  const router = useRouter();
  const { signIn } = useSession();
  const [mode, setMode] = useState<Mode>("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (request: () => Promise<TokenResponse>) => {
    setBusy(true);
    setError(null);
    try {
      signIn(await request());
      // back to where the person came from (e.g. an invite link), never off this site
      await router.push(safeNext(router.query.next) ?? "/lobby");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    run(() => (mode === "login" ? login : register)(username, password));
  };

  return (
    <Box sx={{ maxWidth: 380, mx: "auto", mt: 4 }}>
      <PageTitle title={`${BRAND_NAME} Sign in`} />

      <Typography variant="h1" sx={{ mb: 0.5 }}>
        Play online
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>
        Log in, register, or continue as a Guest.
      </Typography>

      <Tabs
        value={mode}
        onChange={(_, value: Mode) => {
          setMode(value);
          setError(null);
        }}
        variant="fullWidth"
        sx={{ mb: 3 }}
      >
        <Tab value="login" label="Log in" />
        <Tab value="register" label="Register" />
      </Tabs>

      <form onSubmit={submit}>
        <Stack gap={2}>
          <TextField
            label="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            required
            helperText={
              mode === "register"
                ? "3-20 characters: letters, digits, _ and -"
                : undefined
            }
          />
          <TextField
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={
              mode === "login" ? "current-password" : "new-password"
            }
            required
            helperText={
              mode === "register" ? "At least 8 characters" : undefined
            }
          />
          {router.query.reason === "expired" && !error && (
            <Alert severity="info">
              Your session ended. Please log in again, or continue as a Guest.
            </Alert>
          )}
          {error && <Alert severity="error">{error}</Alert>}
          <Button type="submit" variant="contained" disabled={busy}>
            {mode === "login" ? "Log in" : "Create account"}
          </Button>
          {mode === "login" && (
            <Link
              component={NextLink}
              href="/forgot-password"
              variant="body2"
              sx={{ alignSelf: "center" }}
            >
              Forgot password?
            </Link>
          )}
        </Stack>
      </form>

      <Divider sx={{ my: 3 }} />

      <Typography variant="body2" color="text.secondary" mb={1.5}>
        No account? Guests can play casual games but never rated ones.
      </Typography>
      <Button
        fullWidth
        variant="outlined"
        disabled={busy}
        onClick={() => run(playAsGuest)}
      >
        Play as Guest
      </Button>
    </Box>
  );
}
