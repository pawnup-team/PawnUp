import { PageTitle } from "@/components/pageTitle";
import { BRAND_NAME } from "@/constants";
import { useSession } from "@/hooks/useSession";
import { ApiError, changePassword } from "@/lib/api";
import { passwordChangeError } from "@/lib/password";
import {
  Alert,
  Box,
  Button,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import NextLink from "next/link";
import { SyntheticEvent, useState } from "react";

/** Change password, for a registered User. They stay signed in afterwards. */
export default function PasswordPage() {
  const { session, ready } = useSession();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!ready) return null;

  const registered = session && !session.participant.is_guest;

  const submit = async (event: SyntheticEvent) => {
    event.preventDefault();
    setDone(false);
    const problem = passwordChangeError({ current, next, confirm });
    if (problem || !session) return setError(problem);
    setBusy(true);
    setError(null);
    try {
      await changePassword(session.token, current, next);
      setDone(true);
      setCurrent("");
      setNext("");
      setConfirm("");
    } catch (e) {
      setError(
        e instanceof ApiError && e.status === 403
          ? "Your current password is wrong."
          : e instanceof ApiError && e.status === 0
            ? e.message
            : "Could not change the password. Try again in a moment."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box sx={{ maxWidth: 420, mx: "auto", mt: { xs: 1, sm: 4 } }}>
      <PageTitle title={`${BRAND_NAME} Change password`} />
      <Typography variant="h1" sx={{ mb: 2 }}>
        Change password
      </Typography>

      {!registered ? (
        <Paper variant="outlined" sx={{ p: 3, borderRadius: 3 }}>
          <Typography sx={{ mb: 2 }}>
            {session
              ? "Guests have no password. Register an account to set one."
              : "Log in to change your password."}
          </Typography>
          <Button component={NextLink} href="/login" variant="contained">
            Log in or register
          </Button>
        </Paper>
      ) : (
        <form onSubmit={submit} noValidate>
          <Stack gap={2}>
            <TextField
              label="Current password"
              type="password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              autoComplete="current-password"
              required
            />
            <TextField
              label="New password"
              type="password"
              value={next}
              onChange={(e) => setNext(e.target.value)}
              autoComplete="new-password"
              helperText="At least 8 characters"
              required
            />
            <TextField
              label="Confirm new password"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
              required
            />
            {error && <Alert severity="error">{error}</Alert>}
            {done && (
              <Alert severity="success" role="status">
                Password changed. You are still signed in. Other devices where
                you&apos;re signed in stay signed in for up to 7 days.
              </Alert>
            )}
            <Button type="submit" variant="contained" disabled={busy}>
              Change password
            </Button>
          </Stack>
        </form>
      )}
    </Box>
  );
}
