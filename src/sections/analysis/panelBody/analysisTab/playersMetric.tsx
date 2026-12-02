interface Props {
  title: string;
  whiteValue: string | number;
  blackValue: string | number;
}

export default function PlayersMetric({
  title,
  whiteValue,
  blackValue,
}: Props) {
  return (
    <div className="flex items-center justify-center gap-x-[8vw] md:gap-x-10">
      <ValueBlock value={whiteValue} color="white" />

      <span className="truncate text-center text-[0.8em]">{title}</span>

      <ValueBlock value={blackValue} color="black" />
    </div>
  );
}

const ValueBlock = ({
  value,
  color,
}: {
  value: string | number;
  color: "white" | "black";
}) => (
  <span
    className="truncate rounded-[5px] border border-base-300 p-[0.8rem] py-2 text-center text-[0.9em] leading-none font-medium"
    style={{
      backgroundColor: color,
      color: color === "white" ? "black" : "white",
    }}
  >
    {value}
  </span>
);
