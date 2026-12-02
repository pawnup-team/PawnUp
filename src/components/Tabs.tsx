interface Props<T extends string | number> {
  value: T;
  onChange: (value: T) => void;
  items: { value: T; label: string }[];
  label: string;
  /** stretch the tabs across the row */
  fill?: boolean;
  className?: string;
}

/** The one tab strip: daisyUI tabs with the right ARIA roles. */
export default function Tabs<T extends string | number>({
  value,
  onChange,
  items,
  label,
  fill,
  className,
}: Props<T>) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className={`tabs tabs-border ${className ?? ""}`}
    >
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          role="tab"
          aria-selected={value === item.value}
          className={`tab ${fill ? "flex-1" : ""} ${value === item.value ? "tab-active" : ""}`}
          onClick={() => onChange(item.value)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
