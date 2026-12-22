"use client";

import { useEffect, useId, useRef, useState } from "react";
import { usePathname } from "next/navigation";

/** Small dropdown used by the top bar. Closes on Escape, outside click and navigation. */
export function Menu({ label, trigger, triggerClass, children }: { label: string; trigger: React.ReactNode; triggerClass: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const path = usePathname();
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [open]);
  return (
    <div ref={box} className="relative" onBlur={(e) => { if (!box.current?.contains(e.relatedTarget as Node)) setOpen(false); }}>
      <button ref={button} type="button" aria-label={label} aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen((o) => !o)} className={triggerClass}>{trigger}</button>
      {open && (
        <div id={id} className="pop-enter absolute right-0 top-12 z-40 w-56 origin-top-right overflow-hidden rounded-2xl border border-line bg-ink-850 p-1.5 shadow-[var(--shadow-pop)]">
          {children}
        </div>
      )}
    </div>
  );
}
