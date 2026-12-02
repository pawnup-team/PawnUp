"use client";

import NextLink from "next/link";
import { useEffect } from "react";

/** The last line of defence: a render error shows this instead of a blank page. */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div
      role="alert"
      className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center"
    >
      <h1 className="text-2xl font-extrabold">Something went wrong.</h1>
      <p className="text-base-content/70">
        An unexpected error stopped this page. Your saved games are safe. Try
        again, or go back to the start.
      </p>
      <div className="flex gap-3">
        <button type="button" className="btn btn-primary" onClick={reset}>
          Try again
        </button>
        <NextLink href="/" className="btn btn-ghost">
          Home
        </NextLink>
      </div>
    </div>
  );
}
