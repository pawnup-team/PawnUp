"use client";

import Field from "@/components/Field";
import Panel from "@/components/Panel";
import { useSession } from "@/hooks/useSession";
import {
  ApiError,
  login,
  playAsGuest,
  register,
  TokenResponse,
} from "@/lib/api";
import { safeNext } from "@/lib/challenge";
import NextLink from "next/link";
import { useRouter } from "@/hooks/useRouter";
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
    <Panel enter highlight className="mx-auto mt-2 max-w-md sm:mt-8 sm:p-8">
      <h1 className="mb-1 text-center text-3xl font-extrabold">Play online</h1>
      <p className="mb-6 text-center text-base-content/70">
        Log in, register, or continue as a Guest.
      </p>

      <div role="tablist" className="tabs tabs-border mb-6">
        {(["login", "register"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            className={`tab flex-1 ${mode === m ? "tab-active" : ""}`}
            onClick={() => {
              setMode(m);
              setError(null);
            }}
          >
            {m === "login" ? "Log in" : "Register"}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="flex flex-col gap-3">
        <Field
          label="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          required
          hint={
            mode === "register"
              ? "3-20 characters: letters, digits, _ and -"
              : undefined
          }
        />
        <Field
          label="Password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          required
          hint={mode === "register" ? "At least 8 characters" : undefined}
        />
        {router.query.reason === "expired" && !error && (
          <div role="status" className="alert alert-soft alert-info">
            Your session ended. Please log in again, or continue as a Guest.
          </div>
        )}
        {error && (
          <div role="alert" className="alert alert-soft alert-error">
            {error}
          </div>
        )}
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {mode === "login" ? "Log in" : "Create account"}
        </button>
        {mode === "login" && (
          <NextLink
            href="/forgot-password"
            className="link-accent self-center text-sm"
          >
            Forgot password?
          </NextLink>
        )}
      </form>

      <div className="divider my-6" />

      <p className="mb-3 text-sm text-base-content/70">
        No account? Guests can play casual games but never rated ones.
      </p>
      <button
        type="button"
        className="btn btn-outline w-full"
        disabled={busy}
        onClick={() => run(playAsGuest)}
      >
        Play as Guest
      </button>
    </Panel>
  );
}
