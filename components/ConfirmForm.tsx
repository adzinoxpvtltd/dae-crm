"use client";

import { useEffect, useId, useRef, useState } from "react";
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
  cancelLabel = "Cancel",
  dialogFields,
  children,
}: {
  action: (fd: FormData) => Promise<void>;
  confirmMessage: string;
  label: string;
  className?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  dialogFields?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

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
        aria-labelledby={titleId}
        onClose={() => setOpen(false)}
        onClick={(e) => {
          if (e.target === dialogRef.current) setOpen(false);
        }}
        className="m-auto w-[min(92vw,440px)] whitespace-normal overflow-hidden rounded-3xl border border-line-soft bg-[var(--glass-strong)] p-0 text-left text-body shadow-[0_40px_90px_-20px_rgb(0_0_0/0.85)] backdrop-blur-2xl backdrop:bg-black/60 backdrop:backdrop-blur-sm"
      >
        <div className="relative p-6"><div aria-hidden className="pointer-events-none absolute -right-10 -top-12 size-40 rounded-full bg-bad/20 blur-3xl" />
          <div className="mb-3 flex items-center gap-3">
            <span className="relative grid size-11 place-items-center rounded-2xl bg-bad/15 text-bad ring-1 ring-bad/30"><AlertTriangle className="size-5" aria-hidden /></span>
            <h2 id={titleId} className="text-lg font-extrabold tracking-tight text-strong">Are you sure?</h2>
          </div>
          <p className="text-sm text-muted">{confirmMessage}</p>
          {dialogFields && <div className="mt-4">{dialogFields}</div>}
          <div className="mt-6 flex justify-end gap-3">
            <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>{cancelLabel}</button>
            <button type="submit" className="btn-primary">{confirmLabel ?? label}</button>
          </div>
        </div>
      </dialog>
    </form>
  );
}
