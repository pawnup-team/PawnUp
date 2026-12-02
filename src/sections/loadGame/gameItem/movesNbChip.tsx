import { Icon } from "@iconify/react";

export default function MovesNbChip({ movesNb }: { movesNb?: number }) {
  if (!movesNb) return null;

  return (
    <span className="badge badge-soft tooltip" data-tip="Number of Moves">
      <Icon icon="heroicons:hashtag-20-solid" />
      {`${Math.ceil(movesNb / 2)} moves`}
    </span>
  );
}
