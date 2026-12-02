import type { HTMLAttributes } from "react";

interface Props extends HTMLAttributes<HTMLDivElement> {
  /** ringed in the accent: the one card that wants attention */
  highlight?: boolean;
  /** play the short entrance (not for anything that holds a board) */
  enter?: boolean;
}

/**
 * The page's card: a borderless, softly raised, rounded surface. Cards carry no icons;
 * hierarchy comes from type and surface. Pass `className` to adjust spacing or width.
 */
export default function Panel({ highlight, enter, className, ...rest }: Props) {
  return (
    <div
      className={[
        "pu-card p-5 sm:p-6",
        highlight && "ring-2 ring-primary/40",
        enter && "pu-rise",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    />
  );
}
