import "@tanstack/react-table";

declare module "@tanstack/react-table" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData, TValue> {
    /** hide this column below the given Tailwind breakpoint */
    hide?: "sm" | "lg";
  }
}
