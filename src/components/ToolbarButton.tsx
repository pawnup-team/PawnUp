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
  <span className="tooltip" data-tip={tooltip}>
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
