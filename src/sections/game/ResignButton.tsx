import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  alpha,
} from "@mui/material";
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
      <Button
        variant="outlined"
        fullWidth
        disabled={disabled}
        onClick={() => setOpen(true)}
        // the theme makes outlined buttons neutral; Resign is the destructive one
        sx={(theme) => ({
          color: "error.main",
          borderColor: "error.main",
          "&:hover": {
            borderColor: "error.main",
            backgroundColor: alpha(theme.palette.error.main, 0.1),
          },
        })}
      >
        Resign
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        aria-labelledby="resign-title"
      >
        <DialogTitle id="resign-title">Resign this game?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            You will lose the game. This cannot be undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Keep playing</Button>
          <Button
            color="error"
            variant="contained"
            onClick={() => {
              setOpen(false);
              onResign();
            }}
          >
            Resign
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
