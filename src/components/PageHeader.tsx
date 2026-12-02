import type { ReactNode } from "react";

interface Props {
  title: string;
  subtitle?: ReactNode;
  /** centred (landing-style) instead of left-aligned */
  center?: boolean;
  children?: ReactNode;
}

/** The top of every page: title, one supporting line, an optional row of actions. */
export default function PageHeader({
  title,
  subtitle,
  center,
  children,
}: Props) {
  return (
    <header
      className={`pu-enter mb-6 md:mb-8 ${center ? "mx-auto max-w-2xl text-center" : ""}`}
    >
      <h1 className="text-3xl font-extrabold md:text-4xl">{title}</h1>
      {subtitle && (
        <p className="mt-2 text-base text-base-content/70">{subtitle}</p>
      )}
      {children && (
        <div
          className={`mt-4 flex flex-wrap gap-2 ${center ? "justify-center" : ""}`}
        >
          {children}
        </div>
      )}
    </header>
  );
}
