import localFont from "next/font/local";

const chessFont = localFont({
  src: "./chess_merida_unicode.ttf",
});

interface Props {
  san: string;
  color: "w" | "b";
  additionalText?: string;
  className?: string;
  onClick?: () => void;
}

/** A move in SAN with the piece drawn as a chess glyph (inverted in light mode for contrast). */
export default function PrettyMoveSan({
  san,
  color,
  additionalText,
  className,
  onClick,
}: Props) {
  const piece = san.charAt(0);
  const isPiece = piece in unicodeMap;
  const other = color === "w" ? "b" : "w";

  return (
    <span className={className} onClick={onClick}>
      {isPiece && (
        <span style={{ fontFamily: chessFont.style.fontFamily }}>
          <span className="dark:hidden">{unicodeMap[piece][other]}</span>
          <span className="hidden dark:inline">{unicodeMap[piece][color]}</span>
        </span>
      )}
      <span className="whitespace-nowrap">
        {isPiece ? san.slice(1) : san}
        {additionalText}
      </span>
    </span>
  );
}

const unicodeMap: Record<string, Record<"w" | "b", string>> = {
  K: { w: "♚", b: "♔" },
  Q: { w: "♛", b: "♕" },
  R: { w: "♜", b: "♖" },
  B: { w: "♝", b: "♗" },
  N: { w: "♞", b: "♘" },
};
