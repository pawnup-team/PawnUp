import { useState } from "react";
import GameSettingsDialog from "./gameSettingsDialog";
import { gameAtom } from "../states";
import { useAtomValue } from "jotai";

export default function GameSettingsButton() {
  const [openDialog, setOpenDialog] = useState(false);
  const game = useAtomValue(gameAtom);

  return (
    <>
      <button
        type="button"
        className="btn btn-primary"
        onClick={() => setOpenDialog(true)}
      >
        {game.history().length ? "Start new game" : "Start game"}
      </button>

      <GameSettingsDialog
        open={openDialog}
        onClose={() => setOpenDialog(false)}
      />
    </>
  );
}
