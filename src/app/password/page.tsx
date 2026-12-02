"use client";

import Field from "@/components/Field";
import Panel from "@/components/Panel";
import { useSession } from "@/hooks/useSession";
import { ApiError, changePassword } from "@/lib/api";
import { passwordChangeError } from "@/lib/password";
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
    <Panel enter highlight className="mx-auto mt-2 max-w-md sm:mt-8 sm:p-8">
      <h1 className="mb-5 text-center text-3xl font-extrabold">
        Change password
      </h1>

      {!registered ? (
        <div className="text-center">
          <p className="mb-4">
            {session
              ? "Guests have no password. Register an account to set one."
              : "Log in to change your password."}
          </p>
          <NextLink href="/login" className="btn btn-primary">
            Log in or register
          </NextLink>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="flex flex-col gap-3">
          <Field
            label="Current password"
            type="password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            autoComplete="current-password"
            required
          />
          <Field
            label="New password"
            type="password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
            autoComplete="new-password"
            hint="At least 8 characters"
            required
          />
          <Field
            label="Confirm new password"
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
            required
          />
          {error && (
            <div role="alert" className="alert alert-soft alert-error">
              {error}
            </div>
          )}
          {done && (
            <div role="status" className="alert alert-soft alert-success">
              Password changed. You are still signed in. Other devices where
              you&apos;re signed in stay signed in for up to 7 days.
            </div>
          )}
          <button type="submit" className="btn btn-primary" disabled={busy}>
            Change password
          </button>
        </form>
      )}
    </Panel>
  );
}
