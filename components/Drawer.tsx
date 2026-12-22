"use client";

import { useEffect, useRef } from "react";

/**
 * Bottom drawer on the native <dialog>: the browser keeps focus inside, makes the page behind inert,
 * closes it on Escape and returns focus to the button that opened it.
 */
export function Drawer({ open, onClose, label, children }: { open: boolean; onClose: () => void; label: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  // Turning a tablet or widening the window hides the drawer, so it must also close, or the page stays locked.
  useEffect(() => {
    if (!open) return;
    const wide = window.matchMedia("(min-width: 1024px)");
    const check = () => { if (wide.matches) onClose(); };
    check();
    wide.addEventListener("change", check);
    return () => wide.removeEventListener("change", check);
  }, [open, onClose]);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
    if (!open) return;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = before; };
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className="drawer mx-auto mb-0 mt-auto max-h-[88dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-b-0 border-line bg-sidebar p-0 pb-[env(safe-area-inset-bottom)] text-body backdrop:bg-[var(--overlay)] lg:hidden"
    >
      {children}
    </dialog>
  );
}
