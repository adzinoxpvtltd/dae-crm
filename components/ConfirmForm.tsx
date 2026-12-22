"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle } from "lucide-react";

/**
 * A one-button form that asks for confirmation in a dialog before running a server action.
 * `dialogFields` (for example a required reason) render inside the dialog and are submitted with the form.
 */
export function ConfirmForm({
  action,
  confirmMessage,
  label,
  className = "btn-danger",
  confirmLabel,
  dialogFields,
  children,
}: {
  action: (fd: FormData) => Promise<void>;
  confirmMessage: string;
  label: string;
  className?: string;
  confirmLabel?: string;
  dialogFields?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <form action={action} className="inline-flex items-center gap-2">
      {children}
      <button type="button" className={className} onClick={() => setOpen(true)}>
        {label}
      </button>
      {/* showModal() puts the dialog in the top layer, so it is not clipped by tables or cards. */}
      <dialog
        ref={dialogRef}
        onClose={() => setOpen(false)}
        onClick={(e) => {
          if (e.target === dialogRef.current) setOpen(false);
        }}
        className="pop-enter m-auto w-[min(92vw,420px)] whitespace-normal rounded-2xl border border-line bg-ink-800 p-0 text-left text-body shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-sm"
      >
        <div className="p-6">
          <div className="mb-3 flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-full bg-bad/15 text-bad"><AlertTriangle className="size-5" aria-hidden /></span>
            <h2 className="text-base font-semibold text-strong">Are you sure?</h2>
          </div>
          <p className="text-sm text-muted">{confirmMessage}</p>
          {dialogFields && <div className="mt-4">{dialogFields}</div>}
          <div className="mt-6 flex justify-end gap-3">
            <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
            <button type="submit" className="btn-primary">{confirmLabel ?? label}</button>
          </div>
        </div>
      </dialog>
    </form>
  );
}
