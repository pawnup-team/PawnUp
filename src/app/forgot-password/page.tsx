import { PageTitle } from "@/components/pageTitle";
import { BRAND_NAME, CONTACT_EMAIL } from "@/constants";
import { Box, Button, Link, Paper, Typography } from "@mui/material";
import NextLink from "next/link";

/** Until email reset exists, a forgotten password is reset by the team on request. */
export default function ForgotPasswordPage() {
  return (
    <Box sx={{ maxWidth: 480, mx: "auto", mt: { xs: 1, sm: 4 } }}>
      <PageTitle title={`${BRAND_NAME} Forgot password`} />
      <Typography variant="h1" sx={{ mb: 2 }}>
        Forgot your password?
      </Typography>
      <Paper variant="outlined" sx={{ p: 3, borderRadius: 3 }}>
        <Typography sx={{ mb: 1.5 }}>
          We can&apos;t email you a reset link yet. Write to{" "}
          <Link href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</Link> from the
          club with your {BRAND_NAME} username, and we&apos;ll set a temporary
          password.
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 2.5 }}>
          Then log in with it and change it from your account menu.
        </Typography>
        <Button component={NextLink} href="/login" variant="outlined">
          Back to log in
        </Button>
      </Paper>
    </Box>
  );
}
