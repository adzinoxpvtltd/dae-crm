"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";

interface Feed { count: number; more?: number; items: { tone: "ok" | "warn" | "bad" | "info"; text: string; href: string }[] }
const DOT = { ok: "bg-ok", warn: "bg-warn", bad: "bg-bad", info: "bg-info" };

/** Bell with a live count. The list is loaded once after the page is idle, then again each time it is opened. */
export function NotificationBell() {
  const [feed, setFeed] = useState<Feed | null>(null);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const abort = useRef<AbortController | null>(null);
  const panelId = useId();

  // Only the newest request may update the list, so a slow response can never replace fresher data.
  const load = () => {
    abort.current?.abort();
    const ctl = new AbortController();
    abort.current = ctl;
    fetch("/api/notifications", { cache: "no-store", signal: ctl.signal }).then((r) => (r.ok ? r.json() : null)).then((d) => d && setFeed(d)).catch(() => {});
  };

  useEffect(() => {
    const w = window as unknown as { requestIdleCallback?: (cb: () => void) => number; cancelIdleCallback?: (id: number) => void };
    const t = w.requestIdleCallback ? w.requestIdleCallback(load) : window.setTimeout(load, 800);
    return () => {
      if (w.requestIdleCallback) w.cancelIdleCallback?.(t); else clearTimeout(t);
      abort.current?.abort();
    };
  }, []);

  useEffect(() => { if (open) panel.current?.focus(); }, [open]);

  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button
        ref={button}
        type="button"
        aria-haspopup="dialog"
        aria-controls={open ? panelId : undefined}
        aria-label={feed?.count ? `Notifications, ${feed.count} need attention` : "Notifications"}
        aria-expanded={open}
        onClick={() => { setOpen((o) => !o); if (!open) load(); }}
        className="btn-ghost relative size-10 p-0"
      >
        <Bell className={`size-[18px] ${feed?.count ? "[animation:bell-ring_3s_ease-in-out_2s_1]" : ""}`} aria-hidden />
        {!!feed?.count && (
          <span className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-[image:var(--btn-grad)] px-1 text-[10px] font-extrabold leading-5 text-white shadow-[0_4px_12px_-2px_rgb(76_99_255/0.9)]">
            {feed.count > 99 ? "99+" : feed.count}
          </span>
        )}
      </button>
      {open && (
        <div ref={panel} id={panelId} tabIndex={-1} role="dialog" aria-label="Notifications" onBlur={(e) => { if (!box.current?.contains(e.relatedTarget as Node)) setOpen(false); }} className="pop-enter absolute right-0 top-12 z-40 w-[min(92vw,360px)] origin-top-right overflow-hidden rounded-2xl border border-line-soft bg-[var(--glass-strong)] shadow-[0_30px_70px_-20px_rgb(0_0_0/0.8)] backdrop-blur-2xl">
          <div className="flex items-center justify-between border-b border-line-soft px-4 py-3">
            <p className="text-sm font-bold text-strong">Needs your attention</p>
            <span role="status" className="text-xs text-muted">{feed ? `${feed.count} item${feed.count === 1 ? "" : "s"}` : "Loading"}</span>
          </div>
          {!feed ? (
            <div className="space-y-2 p-4">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-10" />)}</div>
          ) : feed.items.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
              <span className="grid size-11 place-items-center rounded-2xl bg-ok/15 text-ok ring-1 ring-ok/30"><CheckCheck className="size-5" aria-hidden /></span>
              <p className="text-sm font-semibold text-strong">All caught up</p>
              <p className="text-xs text-muted">No overdue payments, approvals or follow-ups.</p>
            </div>
          ) : (
            <ul className="max-h-80 divide-y divide-line-soft overflow-y-auto">
              {feed.items.map((it, i) => (
                <li key={i} style={{ animation: `fade-up 0.35s ${i * 40}ms both` }}>
                  <Link href={it.href} onClick={() => setOpen(false)} className="flex items-start gap-3 px-4 py-3 text-sm transition hover:bg-accent-500/10">
                    <span className={`mt-1.5 size-2 shrink-0 rounded-full ${DOT[it.tone]}`} />
                    <span className="text-body">{it.text}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {!!feed?.more && <p className="border-t border-line-soft px-4 py-2.5 text-xs text-muted">and {feed.more} more, see Dashboard</p>}
        </div>
      )}
    </div>
  );
}
