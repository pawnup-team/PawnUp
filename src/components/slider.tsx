import { Icon } from "@iconify/react";
import { ReactNode, useId } from "react";

export interface Props {
  value: number;
  setValue: (value: number) => void;
  min: number;
  max: number;
  label: string;
  /** width in 12ths of the row (kept from the old grid API) */
  size?: number;
  marksFilter?: number;
  step?: number;
  infoContent?: ReactNode;
}

export default function Slider({
  min,
  max,
  label,
  value,
  setValue,
  marksFilter,
  step = 1,
  infoContent,
}: Props) {
  const id = useId();
  const marks = marksFilter
    ? Array.from({ length: max - min + 1 }, (_, i) => i + min).filter(
        (_, i) => i % marksFilter === 0
      )
    : [];

  return (
    <div className="w-full">
      <div className="flex items-center gap-2 text-sm">
        <label id={id} htmlFor={`${id}-input`}>
          {step === 1 && marksFilter ? label : `${label}: ${value}`}
        </label>
        {!!infoContent && (
          <span className="tooltip tooltip-bottom">
            <span className="tooltip-content max-w-sm p-3 text-left text-sm">
              {infoContent}
            </span>
            <Icon
              icon="mdi:info-outline"
              width="1.1rem"
              aria-label="More information"
            />
          </span>
        )}
      </div>
      <input
        id={`${id}-input`}
        type="range"
        className="range range-primary range-sm mt-2 w-full"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-labelledby={id}
        onChange={(e) => setValue(Number(e.target.value))}
      />
      {marks.length > 0 && (
        <div className="mt-1 flex justify-between px-1 text-xs text-base-content/70">
          {marks.map((m) => (
            <span key={m}>{m}</span>
          ))}
        </div>
      )}
    </div>
  );
}
