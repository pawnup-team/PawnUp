import { Icon } from "@iconify/react";

export default function TimeControlChip({
  timeControl,
}: {
  timeControl?: string;
}) {
  if (!timeControl) return null;

  return (
    <span className="badge badge-soft tooltip" data-tip="Time Control">
      <Icon icon="material-symbols:timer-outline" />
      {timeControl}
    </span>
  );
}
