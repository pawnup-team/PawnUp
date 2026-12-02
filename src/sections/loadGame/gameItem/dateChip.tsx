import { Icon } from "@iconify/react";

export default function DateChip({ date }: { date?: string }) {
  if (!date) return null;

  return (
    <span className="badge badge-soft tooltip" data-tip="Date Played">
      <Icon icon="material-symbols:calendar-today" />
      {date}
    </span>
  );
}
