"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { X } from "lucide-react";

const KEY = "dae-dismissed-observations";

export interface Observation { id: string; title: string; href: string; important: boolean }

/** Optional dashboard list. Non-important items can be hidden on this device for the rest of the day. */
export function Observations({ items, day }: { items: Observation[]; day: string }) {
  const [hidden, setHidden] = useState<string[]>([]);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}");
      if (saved.day === day && Array.isArray(saved.ids)) setHidden(saved.ids);
    } catch { /* storage blocked: everything stays visible */ }
  }, [day]);
  const dismiss = (id: string) => {
    const ids = [...hidden, id];
    setHidden(ids);
    try { localStorage.setItem(KEY, JSON.stringify({ day, ids })); } catch { /* not remembered */ }
  };
  const shown = items.filter((i) => i.important || !hidden.includes(i.id));
  if (shown.length === 0) return <p className="text-sm text-muted">No observations to show.</p>;
  return (
    <ul className="divide-y divide-line-soft">
      {shown.map((i) => (
        <li key={i.id} className="flex items-center gap-3 py-1">
          <span className={`size-1.5 shrink-0 rounded-full ${i.important ? "bg-warn" : "bg-accent-400"}`} aria-hidden />
          <Link href={i.href} className="min-w-0 flex-1 py-2 text-sm text-strong hover:underline">{i.title}</Link>
          {!i.important && (
            <button type="button" onClick={() => dismiss(i.id)} aria-label={`Hide: ${i.title}`} className="grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-ink-700 hover:text-strong">
              <X className="size-4" aria-hidden />
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
