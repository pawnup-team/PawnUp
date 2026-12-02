"use client";

import Panel from "@/components/Panel";
import { BRAND_NAME, CONTACT_EMAIL } from "@/constants";
import NextLink from "next/link";

/** Until email reset exists, a forgotten password is reset by the team on request. */
export default function ForgotPasswordPage() {
  return (
    <div className="mx-auto mt-2 max-w-lg sm:mt-8">
      <h1 className="mb-5 text-center text-3xl font-extrabold">
        Forgot your password?
      </h1>
      <Panel enter highlight className="text-center sm:p-8">
        <p className="mb-3">
          We can&apos;t email you a reset link yet. Write to{" "}
          <a className="link-accent" href={`mailto:${CONTACT_EMAIL}`}>
            {CONTACT_EMAIL}
          </a>{" "}
          from the club with your {BRAND_NAME} username, and we&apos;ll set a
          temporary password.
        </p>
        <p className="mb-5 text-base-content/70">
          Then log in with it and change it from your account menu.
        </p>
        <NextLink href="/login" className="btn btn-outline">
          Back to log in
        </NextLink>
      </Panel>
    </div>
  );
}
