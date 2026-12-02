import Modal from "@/components/Modal";
import { useState } from "react";

interface Props {
  onResign: () => void;
  disabled?: boolean;
}

/** Resign, behind a confirm step: it ends the game at once and cannot be undone. */
export default function ResignButton({ onResign, disabled }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="btn btn-outline btn-error w-full"
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        Resign
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Resign this game?"
        actions={
          <>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setOpen(false)}
            >
              Keep playing
            </button>
            <button
              type="button"
              className="btn btn-error"
              onClick={() => {
                setOpen(false);
                onResign();
              }}
            >
              Resign
            </button>
          </>
        }
      >
        <p>You will lose the game. This cannot be undone.</p>
      </Modal>
    </>
  );
}
