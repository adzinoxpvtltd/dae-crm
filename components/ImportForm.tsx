"use client";

import { startTransition, useActionState, useEffect } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2, TriangleAlert } from "lucide-react";
import type { ImportState } from "@/lib/import";
import { useToast } from "./Toast";

export function ImportForm({ action }: { action: (prev: ImportState, fd: FormData) => Promise<ImportState> }) {
  const [state, formAction, pending] = useActionState(action, {});
  const { toast } = useToast();
  const s = state.summary;

  useEffect(() => {
    if (state.ok) toast(state.ok, "success");
  }, [state, toast]);

  return (
    <form
      method="post"
      encType="multipart/form-data"
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        // Include the button that was pressed (check or import) in the form data.
        const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null);
        startTransition(() => formAction(data));
      }}
    >
      <div>
        <label htmlFor="file" className="label">CSV file</label>
        <input id="file" name="file" type="file" accept=".csv,text/csv" required className="input cursor-pointer border-dashed py-6 file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-[image:var(--btn-grad)] file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-white" />
        <p className="mt-1 text-xs text-muted">Excel: File, Save As, CSV. Up to 300 clients at a time.</p>
      </div>

      {state.error && <p role="alert" className="rounded-xl border border-bad/40 bg-bad/10 px-3.5 py-2.5 text-sm text-bad">{state.error}</p>}

      {s && (
        <div className="space-y-4 rounded-2xl border border-line-soft bg-ink-900/40 p-4 text-sm">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["Rows in file", s.total, "text-strong"],
              ["Ready to import", s.valid, "text-ok"],
              ["Already exist", s.duplicates, "text-muted"],
              ["With problems", s.errors.length, s.errors.length ? "text-bad" : "text-muted"],
            ].map(([k, v, c]) => (
              <div key={k as string} className="rounded-xl border border-line-soft bg-ink-800/60 px-3 py-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">{k as string}</p>
                <p className={`text-xl font-extrabold tracking-tight ${c as string}`}>{v as number}</p>
              </div>
            ))}
          </div>
          {s.imported !== undefined && (
            <p className="flex items-center gap-2 font-medium text-ok"><CheckCircle2 className="size-4" aria-hidden /> {s.imported} clients imported.{" "}
              <Link href="/clients" className="text-accent-400 underline">View clients</Link></p>
          )}
          {s.errors.length > 0 && (
            <div>
              <p className="mb-1 flex items-center gap-2 font-medium text-bad"><TriangleAlert className="size-4" aria-hidden /> Fix these rows in your file (rows with problems are not imported):</p>
              <ul className="max-h-48 list-disc space-y-0.5 overflow-auto pl-6 text-muted">
                {s.errors.slice(0, 50).map((er, i) => <li key={i}>Line {er.line}: {er.message}</li>)}
              </ul>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <button type="submit" name="intent" value="check" disabled={pending} className="btn-ghost">
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden />} Check file
        </button>
        <button type="submit" name="intent" value="import" disabled={pending || !s || s.valid === 0 || s.imported !== undefined} className="btn-primary">
          Import {s && s.imported === undefined ? `${s.valid} client${s.valid === 1 ? "" : "s"}` : "clients"}
        </button>
      </div>
    </form>
  );
}
