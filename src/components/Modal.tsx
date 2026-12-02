import { ReactNode, useEffect, useRef } from "react";

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** footer buttons */
  actions?: ReactNode;
  /** a wider box, for dialogs that hold a list or a form with columns */
  wide?: boolean;
}

/** The one dialog: a native <dialog> (focus trap, Escape and backdrop click come with it). */
export default function Modal({
  open,
  onClose,
  title,
  children,
  actions,
  wide,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog ref={ref} className="modal" onClose={onClose}>
      <div className={`modal-box ${wide ? "max-w-3xl" : ""}`}>
        <h2 className="mb-4 text-xl font-bold">{title}</h2>
        {open && children}
        {actions && <div className="modal-action">{actions}</div>}
      </div>
      <form method="dialog" className="modal-backdrop">
        <button aria-label="Close">close</button>
      </form>
    </dialog>
  );
}
