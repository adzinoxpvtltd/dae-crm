"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { AlertTriangle, CircleCheck } from "lucide-react";

/** Blocks a second click while the action runs, then closes the dialog. */
function SubmitButton({ label, onDone }: { label: string; onDone: () => void }) {
  const { pending } = useFormStatus();
  const was = useRef(false);
  useEffect(() => {
    if (was.current && !pending) onDone();
    was.current = pending;
  }, [pending, onDone]);
  return (
    <button type="submit" aria-disabled={pending} onClick={(e) => { if (pending) e.preventDefault(); }} className={`btn-primary ${pending ? "pointer-events-none opacity-60" : ""}`}>
      {pending ? "Working..." : label}
    </button>
  );
}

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
  title = "Are you sure?",
  tone = "danger",
}: {
  action: (fd: FormData) => Promise<void>;
  confirmMessage: string;
  label: string;
  className?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  dialogFields?: React.ReactNode;
  children?: React.ReactNode;
  title?: string;
  /** "confirm" for a step that is deliberate but not destructive, such as approving. */
  tone?: "danger" | "confirm";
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
        className="m-auto w-[min(92vw,440px)] whitespace-normal max-h-[90dvh] overflow-y-auto rounded-3xl border border-line-soft bg-ink-850 p-0 text-left text-body shadow-[var(--shadow-pop)] backdrop:bg-black/70"
      >
        <div className="relative p-6">          <div className="mb-3 flex items-center gap-3">
            <span className={`relative grid size-11 shrink-0 place-items-center rounded-2xl ring-1 ${tone === "danger" ? "bg-bad/15 text-bad ring-bad/30" : "bg-ok/15 text-ok ring-ok/30"}`}>
              {tone === "danger" ? <AlertTriangle className="size-5" aria-hidden /> : <CircleCheck className="size-5" aria-hidden />}
            </span>
            <h2 id={titleId} className="display text-lg">{title}</h2>
          </div>
          <p className="text-sm text-muted">{confirmMessage}</p>
          {dialogFields && <div className="mt-4">{dialogFields}</div>}
          <div className="mt-6 flex justify-end gap-3">
            <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>{cancelLabel}</button>
            <SubmitButton label={confirmLabel ?? label} onDone={() => setOpen(false)} />
          </div>
        </div>
      </dialog>
    </form>
  );
}
