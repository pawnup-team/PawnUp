import NextLink from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center">
      <p className="font-display text-7xl font-extrabold text-accent">404</p>
      <h1 className="text-2xl font-extrabold">That square is empty.</h1>
      <p className="text-base-content/70">
        The page you were looking for does not exist or has moved.
      </p>
      <NextLink href="/" className="btn btn-primary">
        Back to the start
      </NextLink>
    </div>
  );
}
