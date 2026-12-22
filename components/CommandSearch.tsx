"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CornerDownLeft, Search } from "lucide-react";

export interface SearchRoute { href: string; label: string; group: "Pages" | "Actions" }
interface Hit { href: string; label: string; meta: string; group: string }
interface ClientRow { id: string; name: string; business: string; mobile: string; status: string }

/** Command search: "/" or Ctrl+K. Searches the clients you can see, plus pages and actions. */
export function CommandSearch({ routes }: { routes: SearchRoute[] }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useId();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const [clients, setClients] = useState<ClientRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const loadedAt = useRef(0);
  const results = useRef<HTMLUListElement>(null);
  useEffect(() => { results.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" }); }, [at]);

  const show = useCallback(() => {
    setQ(""); setAt(0); setOpen(true);
    if (Date.now() - loadedAt.current < 60_000) return;
    setFailed(false);
    fetch("/api/search", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { clients: ClientRow[] }) => { setClients(d.clients); loadedAt.current = Date.now(); })
      .catch(() => setFailed(true));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); show(); }
      else if (e.key === "/" && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); show(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [show]);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) { d.showModal(); input.current?.focus(); }
    if (!open && d.open) d.close();
  }, [open]);

  const hits = useMemo<Hit[]>(() => {
    const term = q.trim().toLowerCase();
    const found: Hit[] = !term || !clients ? [] : clients
      .filter((c) => [c.name, c.business, c.mobile, c.id].some((v) => v.toLowerCase().includes(term)))
      .slice(0, 6)
      .map((c) => ({ href: `/clients/${c.id}`, label: c.name, meta: [c.business, c.mobile, c.status !== "active" ? c.status : ""].filter(Boolean).join(" · "), group: "Clients" }));
    const nav = routes.filter((r) => !term || r.label.toLowerCase().includes(term)).map((r) => ({ href: r.href, label: r.label, meta: "", group: r.group }));
    return [...found, ...nav];
  }, [q, clients, routes]);

  const go = (href: string) => { setOpen(false); router.push(href); };

  return (
    <>
      <button type="button" onClick={show} aria-haspopup="dialog" aria-label="Search" title="Search (/ or Ctrl+K)" className="flex h-11 min-w-11 items-center justify-center gap-2.5 rounded-xl border border-line-soft bg-ink-800 px-3 text-sm text-muted transition hover:border-accent-700 hover:text-strong sm:h-10 sm:justify-start md:w-64">
        <Search className="size-4 shrink-0" aria-hidden />
        <span className="hidden md:inline">Search clients and pages</span>
        <span className="kbd ml-auto hidden md:inline" aria-hidden>/</span>
      </button>

      <dialog
        ref={dialog}
        aria-label="Search"
        onClose={() => setOpen(false)}
        onClick={(e) => { if (e.target === dialog.current) setOpen(false); }}
        className="mx-auto mt-[10vh] w-[min(94vw,560px)] overflow-hidden rounded-3xl border border-line bg-ink-850 p-0 text-body shadow-[var(--shadow-pop)] backdrop:bg-black/70"
      >
        <div className="flex items-center gap-3 border-b border-line-soft px-4">
          <Search className="size-4 shrink-0 text-accent-400" aria-hidden />
          <input
            ref={input}
            value={q}
            onChange={(e) => { setQ(e.target.value); setAt(0); }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setAt((i) => Math.max(0, Math.min(hits.length - 1, i + 1))); }
              else if (e.key === "ArrowUp") { e.preventDefault(); setAt((i) => Math.max(0, i - 1)); }
              else if (e.key === "Enter" && hits[at]) { e.preventDefault(); go(hits[at].href); }
            }}
            role="combobox"
            aria-expanded="true"
            aria-controls={list}
            aria-activedescendant={hits[at] ? `${list}-${at}` : undefined}
            aria-label="Search by client name, mobile or page"
            placeholder="Client name, mobile or page"
            autoComplete="off"
            className="bare w-full bg-transparent py-4 text-base text-strong placeholder:text-muted"
          />
          <span className="kbd">Esc</span>
        </div>
        <ul ref={results} id={list} role="listbox" aria-label="Results" className="max-h-[52dvh] overflow-y-auto p-2">
          {!!q.trim() && !clients && !failed && [0, 1].map((i) => <li key={`s${i}`} role="presentation" className="skeleton mx-1 mb-2 h-11" />)}
          {hits.map((h, i) => (
            <li key={h.href} role="presentation">
              {h.group !== hits[i - 1]?.group && <p className="px-3 pb-1 pt-3 text-[10px] font-bold uppercase tracking-[0.18em] text-muted" aria-hidden>{h.group}</p>}
              <button
                type="button"
                id={`${list}-${i}`}
                role="option"
                aria-selected={i === at}
                onMouseMove={() => setAt(i)}
                onClick={() => go(h.href)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm ${i === at ? "bg-ink-700 text-strong" : ""}`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{h.label}</span>
                  {h.meta && <span className="block truncate text-xs text-muted">{h.meta}</span>}
                </span>
                {i === at && <CornerDownLeft className="size-4 text-accent-400" aria-hidden />}
              </button>
            </li>
          ))}
        </ul>
        <p role="status" className="border-t border-line-soft px-4 py-2.5 text-xs text-muted">
          {failed ? "Clients could not be loaded. Pages still work." : q.trim() && !clients ? "Loading clients…" : q.trim() && hits.length === 0 ? "Nothing matches that search." : "Up and down to choose, Enter to open."}
        </p>
      </dialog>
    </>
  );
}
