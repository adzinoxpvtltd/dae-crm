"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { CheckCircle2, X, XCircle } from "lucide-react";

type Kind = "success" | "error";
interface ToastItem { id: number; message: string; kind: Kind }
interface ToastApi { toast: (message: string, kind?: Kind) => void }

const Ctx = createContext<ToastApi>({ toast: () => {} });
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => setItems((l) => l.filter((t) => t.id !== id)), []);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const arm = useCallback((id: number, ms: number) => {
    clearTimeout(timers.current.get(id));
    timers.current.set(id, setTimeout(() => dismiss(id), ms));
  }, [dismiss]);
  const hold = useCallback((id: number) => clearTimeout(timers.current.get(id)), []);
  const toast = useCallback(
    (message: string, kind: Kind = "success") => {
      const id = nextId.current++;
      setItems((l) => [...l.slice(-3), { id, message, kind }]);
      if (kind === "success") arm(id, 5500); // errors stay until the person dismisses them (WCAG 2.2.1)
    },
    [arm],
  );
  const api = useMemo(() => ({ toast }), [toast]);

  return (
    <Ctx.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed bottom-20 right-4 z-[60] flex w-[min(92vw,360px)] flex-col gap-2 lg:bottom-6">
        {items.map((t) => (
          <div
            key={t.id}
            role={t.kind === "error" ? "alert" : "status"}
            onMouseEnter={() => hold(t.id)}
            onMouseLeave={() => t.kind === "success" && arm(t.id, 2500)}
            onFocus={() => hold(t.id)}
            className={`toast-enter pointer-events-auto relative flex items-start gap-3 overflow-hidden rounded-2xl border px-4 py-3 text-sm shadow-[var(--shadow-pop)] ${
              t.kind === "error" ? "border-bad/50 bg-ink-850 text-bad" : "border-ok/40 bg-ink-850 text-ok"
            }`}
          >
            {t.kind === "error" ? <XCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> : <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />}
            <p className="flex-1 text-strong">{t.message}</p>
            <button type="button" onClick={() => dismiss(t.id)} aria-label="Dismiss" className="-m-1 rounded-lg p-1.5 text-muted transition hover:rotate-90 hover:text-strong">
              <X className="size-4" />
            </button>
            {t.kind === "success" && <span aria-hidden className={`toast-bar absolute inset-x-0 bottom-0 h-0.5 bg-ok`} />}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

/** Shows a toast for `?notice=...` set by a server action redirect, then removes it from the URL. */
export function NoticeFromUrl() {
  const params = useSearchParams();
  const pathname = usePathname();
  const { toast } = useToast();
  const raw = params.get("notice");
  // Signed-out pages are reachable by a link from anyone, so they only show the one message the app sends there.
  const open = pathname === "/login" || pathname === "/forgot-password" || pathname === "/reset-password";
  const notice = open && raw !== "Password changed. Please sign in." ? null : raw;
  const shown = useRef<string | null>(null);

  useEffect(() => {
    if (!notice || shown.current === notice) return;
    shown.current = notice;
    toast(notice, "success");
    const q = new URLSearchParams(params.toString());
    q.delete("notice");
    window.history.replaceState(null, "", q.size ? `${pathname}?${q}` : pathname);
  }, [notice, params, pathname, toast]);

  return null;
}
