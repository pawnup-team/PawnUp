import { useState } from "react";
import EngineSettingsDialog from "./engineSettingsDialog";
import { Icon } from "@iconify/react";

export default function EngineSettingsButton() {
  const [openDialog, setOpenDialog] = useState(false);

  return (
    <>
      <button
        type="button"
        title="Engine settings"
        aria-label="Engine settings"
        // floats only from lg: narrower than that it would cover board controls, the tab bar or the footer
        className="btn btn-circle btn-secondary shadow lg:fixed lg:right-4 lg:bottom-4 lg:z-20"
        onClick={() => setOpenDialog(true)}
      >
        <Icon icon="mdi:settings" height={20} />
      </button>

      <EngineSettingsDialog
        open={openDialog}
        onClose={() => setOpenDialog(false)}
      />
    </>
  );
}
