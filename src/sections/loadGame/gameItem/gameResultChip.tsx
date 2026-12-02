interface Props {
  result?: string;
  perspectiveUserColor: "white" | "black";
}

export default function GameResultChip({
  result,
  perspectiveUserColor,
}: Props) {
  const { label, tone } = getResultSpecs(perspectiveUserColor, result);

  return (
    <span
      className={`badge ${tone} min-w-10 font-semibold tooltip`}
      data-tip={label}
    >
      {result}
    </span>
  );
}

const getResultSpecs = (
  perspectiveUserColor: "white" | "black",
  result?: string
) => {
  const won =
    (result === "1-0" && perspectiveUserColor === "white") ||
    (result === "0-1" && perspectiveUserColor === "black");
  const lost =
    (result === "1-0" && perspectiveUserColor === "black") ||
    (result === "0-1" && perspectiveUserColor === "white");

  if (won || lost) {
    return {
      label: result === "1-0" ? "White won" : "Black won",
      tone: won ? "badge-soft badge-success" : "badge-soft badge-error",
    };
  }
  if (result === "1/2-1/2")
    return { label: "Draw", tone: "badge-soft badge-info" };
  return { label: "Game in Progress", tone: "badge-soft" };
};
