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
        <input id="file" name="file" type="file" accept=".csv,text/csv" required className="input cursor-pointer border-dashed py-6 file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-ink-700 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-strong" />
        <p className="mt-1 text-xs text-muted">Excel: File, Save As, CSV. Up to 300 clients at a time.</p>
      </div>

      {state.error && <p role="alert" className="rounded-xl border border-bad/40 bg-bad/10 px-3.5 py-2.5 text-sm text-bad">{state.error}</p>}

      {s && (
        <div className="space-y-4 border-t border-line-soft pt-5 text-sm">
          <h3 className="display text-lg">{s.imported !== undefined ? "Import result" : "Check result"}</h3>
          <dl className="stat-strip grid-cols-2 sm:grid-cols-4">
            {[
              ["Rows in file", s.total, ""],
              ["Ready to import", s.valid, "!text-ok"],
              ["Already exist", s.duplicates, "!text-muted"],
              ["With problems", s.errors.length, s.errors.length ? "!text-bad" : "!text-muted"],
            ].map(([k, v, c]) => (
              <div key={k as string} className="min-w-0 p-3.5">
                <dt className="text-xs font-semibold text-muted">{k as string}</dt>
                <dd className={`figure mt-2 text-3xl leading-none ${c as string}`}>{v as number}</dd>
              </div>
            ))}
          </dl>
          {s.imported !== undefined && (
            <p className="flex flex-wrap items-center gap-2 rounded-xl border border-ok/40 bg-ok/10 px-3.5 py-2.5 font-medium text-ok"><CheckCircle2 className="size-4" aria-hidden /> {s.imported} clients imported.{" "}
              <Link href="/clients" className="inline-flex min-h-11 items-center text-accent-400 underline sm:min-h-0">View clients</Link></p>
          )}
          {s.errors.length > 0 && (
            <div className="rounded-xl border border-bad/40 p-3.5">
              <p className="mb-2 flex items-start gap-2 font-medium text-bad"><TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> Fix these rows in your file (rows with problems are not imported):</p>
              <ul className="max-h-48 divide-y divide-line-soft overflow-auto break-words text-muted">
                {s.errors.slice(0, 50).map((er, i) => <li key={i} className="py-1.5">Line {er.line}: {er.message}</li>)}
              </ul>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <button type="submit" name="intent" value="check" disabled={pending} className="btn-ghost max-sm:min-h-11">
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden />} Check file
        </button>
        <button type="submit" name="intent" value="import" disabled={pending || !s || s.valid === 0 || s.imported !== undefined} className="btn-primary max-sm:min-h-11">
          Import {s && s.imported === undefined ? `${s.valid} client${s.valid === 1 ? "" : "s"}` : "clients"}
        </button>
      </div>
    </form>
  );
}
