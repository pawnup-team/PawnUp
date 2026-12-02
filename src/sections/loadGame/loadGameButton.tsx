import { useState } from "react";
import NewGameDialog from "./loadGameDialog";
import { Chess } from "chess.js";

interface Props {
  setGame?: (game: Chess) => Promise<void>;
  label?: string;
  size?: "small" | "medium" | "large";
}

const SIZES = { small: "btn-sm", medium: "", large: "btn-lg" } as const;

export default function LoadGameButton({
  setGame,
  label,
  size = "medium",
}: Props) {
  const [openDialog, setOpenDialog] = useState(false);

  return (
    <>
      <button
        type="button"
        className={`btn btn-primary ${SIZES[size]}`}
        onClick={() => setOpenDialog(true)}
      >
        {label || "Add game"}
      </button>

      <NewGameDialog
        open={openDialog}
        onClose={() => setOpenDialog(false)}
        setGame={setGame}
      />
    </>
  );
}
