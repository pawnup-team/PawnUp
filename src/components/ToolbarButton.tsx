import { Icon } from "@iconify/react";

interface Props {
  tooltip: string;
  icon: string;
  onClick?: () => void;
  disabled?: boolean;
  iconHeight?: number;
}

export const ToolbarButton = ({
  tooltip,
  icon,
  onClick,
  disabled = false,
  iconHeight = 24,
}: Props) => (
  // A hidden tooltip is still laid out, centred under its button, and the edge one pushed phones
  // sideways. Phones have no hover (aria-label names the button), so tooltips start at `sm`.
  <span className="sm:tooltip" data-tip={tooltip}>
    <button
      type="button"
      onClick={onClick}
      aria-label={tooltip}
      disabled={disabled}
      className="btn btn-ghost h-11 px-4"
    >
      <Icon icon={icon} height={iconHeight} />
    </button>
  </span>
);
