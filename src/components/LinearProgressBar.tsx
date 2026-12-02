const LinearProgressBar = ({
  value,
  label,
}: {
  value: number;
  label: string;
}) => {
  if (value === 0) return null;

  return (
    <div className="flex w-[90%] items-center justify-center gap-4">
      <span className="text-center text-xs">{label}</span>
      <progress
        className="progress progress-primary w-full"
        value={value}
        max={100}
      />
      <span className="text-sm text-base-content/70">{`${Math.round(value)}%`}</span>
    </div>
  );
};

export default LinearProgressBar;
