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
  const toast = useCallback(
    (message: string, kind: Kind = "success") => {
      const id = nextId.current++;
      setItems((l) => [...l.slice(-3), { id, message, kind }]);
      setTimeout(() => dismiss(id), 4500);
    },
    [dismiss],
  );
  const api = useMemo(() => ({ toast }), [toast]);

  return (
    <Ctx.Provider value={api}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed bottom-20 right-4 z-[60] flex w-[min(92vw,360px)] flex-col gap-2 lg:bottom-6">
        {items.map((t) => (
          <div
            key={t.id}
            role={t.kind === "error" ? "alert" : "status"}
            className={`toast-enter pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-xl backdrop-blur ${
              t.kind === "error" ? "border-bad/50 bg-ink-800 text-bad" : "border-ok/50 bg-ink-800 text-ok"
            }`}
          >
            {t.kind === "error" ? <XCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> : <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />}
            <p className="flex-1 text-strong">{t.message}</p>
            <button type="button" onClick={() => dismiss(t.id)} aria-label="Dismiss" className="text-muted hover:text-strong">
              <X className="size-4" />
            </button>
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
  const notice = params.get("notice");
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
