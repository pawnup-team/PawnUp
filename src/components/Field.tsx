import type { InputHTMLAttributes } from "react";

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: boolean;
}

/** A labelled text input: the one form field of the app. */
export default function Field({
  label,
  hint,
  error,
  className,
  ...rest
}: Props) {
  return (
    <label className="fieldset">
      <span className="fieldset-legend">{label}</span>
      <input
        className={`input w-full ${error ? "input-error" : ""} ${className ?? ""}`}
        {...rest}
      />
      {hint && <span className="label whitespace-normal">{hint}</span>}
    </label>
  );
}
