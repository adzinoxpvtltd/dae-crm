"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Bell, CalendarClock, CheckCheck, MessageSquare, ShieldCheck } from "lucide-react";

type Tone = "ok" | "warn" | "bad" | "info";
interface Item { tone: Tone; text: string; href: string }
interface Feed { count: number; more?: number; items: Item[] }

// The kind of each entry follows the tone the notifications API gives it.
const KIND: Record<Tone, { label: string; icon: typeof Bell; cls: string }> = {
  warn: { label: "Approval", icon: ShieldCheck, cls: "text-warn" },
  bad: { label: "Overdue", icon: AlertTriangle, cls: "text-bad" },
  info: { label: "Due today", icon: CalendarClock, cls: "text-info" },
  ok: { label: "Follow-up", icon: MessageSquare, cls: "text-ok" },
};
const SEEN = "dae-seen-notices";
const idOf = (i: Item) => `${i.href}|${i.text}`;

/**
 * Bell with a live count. The list is loaded once after the page is idle and again each time it is opened.
 * "New" marks entries not yet seen in this browser (kept in localStorage; the server has no read state).
 */
export function NotificationBell() {
  const [feed, setFeed] = useState<Feed | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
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
    setFailed(false);
    fetch("/api/notifications", { cache: "no-store", signal: ctl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: Feed) => setFeed(d))
      .catch((e: Error) => { if (e.name !== "AbortError") setFailed(true); });
  };

  useEffect(() => {
    const w = window as unknown as { requestIdleCallback?: (cb: () => void) => number; cancelIdleCallback?: (id: number) => void };
    const t = w.requestIdleCallback ? w.requestIdleCallback(load) : window.setTimeout(load, 800);
    return () => {
      if (w.requestIdleCallback) w.cancelIdleCallback?.(t); else clearTimeout(t);
      abort.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!open || !feed) return;
    let seen: string[] = [];
    try { seen = JSON.parse(localStorage.getItem(SEEN) ?? "[]"); } catch { /* start fresh */ }
    const ids = feed.items.map(idOf);
    const unseen = ids.filter((id) => !seen.includes(id));
    if (unseen.length) setFresh((old) => new Set([...old, ...unseen]));
    try { localStorage.setItem(SEEN, JSON.stringify(ids)); } catch { /* nothing to remember */ }
  }, [open, feed]);

  useEffect(() => {
    if (!open) return;
    panel.current?.focus();
    const down = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [open]);

  const toggle = () => {
    if (!open) { load(); setFresh(new Set()); }
    setOpen((o) => !o);
  };

  return (
    <div ref={box} className="relative" onBlur={(e) => { if (e.relatedTarget && !box.current?.contains(e.relatedTarget as Node)) setOpen(false); }}>
      <button
        ref={button}
        type="button"
        title="Notifications"
        aria-haspopup="dialog"
        aria-controls={open ? panelId : undefined}
        aria-label={feed?.count ? `Notifications, ${feed.count} need attention` : "Notifications"}
        aria-expanded={open}
        onClick={toggle}
        className="btn-ghost relative size-10 p-0 max-sm:size-11"
      >
        <Bell className={`size-[18px] ${feed?.count ? "[animation:bell-ring_3s_ease-in-out_2s_1]" : ""}`} aria-hidden />
        {!!feed?.count && (
          <span className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-accent-400 px-1 text-[11px] font-bold leading-5 text-on-accent">
            {feed.count > 99 ? "99+" : feed.count}
          </span>
        )}
      </button>
      {open && (
        <div
          ref={panel}
          id={panelId}
          tabIndex={-1}
          role="dialog"
          aria-label="Notifications"
          className="pop-enter fixed inset-x-3 top-[4.25rem] z-40 origin-top-right overflow-hidden rounded-2xl border border-line bg-elevated shadow-[var(--shadow-pop)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-[360px]"
        >
          <div className="flex items-center justify-between border-b border-line-soft px-4 py-3">
            <p className="display text-base">Needs your attention</p>
            <span role="status" className="text-xs text-muted">{feed ? `${feed.count} item${feed.count === 1 ? "" : "s"}` : failed ? "Unavailable" : "Loading"}</span>
          </div>
          {failed ? (
            <div className="flex flex-col items-center gap-3 px-4 py-8 text-center">
              <p className="text-sm text-muted">Notifications could not be loaded.</p>
              <button type="button" onClick={() => { panel.current?.focus(); load(); }} className="btn-ghost">Try again</button>
            </div>
          ) : !feed ? (
            <div className="space-y-2 p-4">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-12" />)}</div>
          ) : feed.items.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
              <span className="avatar size-11 !text-ok"><CheckCheck className="size-5" aria-hidden /></span>
              <p className="text-sm font-semibold text-strong">All caught up</p>
              <p className="text-xs text-muted">No overdue payments, approvals or follow-ups.</p>
            </div>
          ) : (
            <ul className="max-h-[min(60dvh,calc(100dvh-15rem))] divide-y divide-line-soft overflow-y-auto">
              {feed.items.map((it) => {
                const kind = KIND[it.tone];
                return (
                  <li key={idOf(it)}>
                    <Link href={it.href} onClick={() => setOpen(false)} className={`flex items-start gap-3 px-4 py-3 transition-colors hover:bg-ink-700 ${fresh.has(idOf(it)) ? "bg-accent-400/5" : ""}`}>
                      <kind.icon className={`mt-0.5 size-4 shrink-0 ${kind.cls}`} aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.1em] text-muted">
                          {kind.label}
                          {fresh.has(idOf(it)) && <span className="rounded bg-accent-400 px-1 text-on-accent">New</span>}
                        </span>
                        <span className="mt-0.5 block text-sm text-body">{it.text}</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          {!failed && !!feed?.more && <p className="border-t border-line-soft px-4 py-2.5 text-xs text-muted">and {feed.more} more, see the Dashboard</p>}
        </div>
      )}
    </div>
  );
}
