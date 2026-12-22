"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { CheckCircle2, FileSpreadsheet, Loader2, TriangleAlert, Upload, X } from "lucide-react";
import { MAX_IMPORT_ROWS, type ImportState } from "@/lib/import";
import { formatDate, formatINR } from "@/lib/utils";
import { useToast } from "./Toast";

const MAX_BYTES = 1_000_000; // same limit as the server action
const STEPS = ["Choose file", "Check", "Confirm", "Done"];

/** A server result together with the exact file and button that produced it. */
type Result = ImportState & { file?: File; intent?: string };

const clients = (n: number) => `${n} client${n === 1 ? "" : "s"}`;
const size = (bytes: number) => (bytes < 1024 ? `${bytes} B` : bytes < 1_048_576 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1_048_576).toFixed(1)} MB`);

export function ImportForm({ action }: { action: (prev: ImportState, fd: FormData) => Promise<ImportState> }) {
  const [state, formAction, pending] = useActionState(async (prev: Result, fd: FormData): Promise<Result> => {
    const sent = { file: fd.get("file") as File, intent: String(fd.get("intent")) };
    try {
      return { ...(await action(prev, fd)), ...sent };
    } catch (e) {
      unstable_rethrow(e);
      return {
        ...sent,
        error: sent.intent === "import"
          ? "The server did not confirm the import. Look at the client list before trying again."
          : "Could not check the file. Try again, or choose the file again if you edited it.",
      };
    }
  }, {} as Result);
  const { toast } = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [dropError, setDropError] = useState("");
  const [sending, setSending] = useState("check");

  // Results only count for the file that is selected right now.
  const current = file !== null && state.file === file;
  const s = current ? state.summary : undefined;
  const done = s?.imported !== undefined;
  const tooBig = file !== null && file.size > MAX_BYTES;
  const canImport = !!s && !done && !state.error && s.valid > 0;
  const step = done ? 3 : canImport ? 2 : file ? 1 : 0;
  const localError = dropError || (tooBig ? "The file is too large (limit 1 MB). Split it into smaller files." : file?.size === 0 ? "This file is empty." : "");

  useEffect(() => {
    if (state.ok) toast(state.ok, "success");
  }, [state, toast]);

  function drop(files: FileList) {
    setDragging(false);
    if (pending || !input.current || files.length === 0) return;
    const f = files[0];
    if (files.length > 1 || !(/\.csv$/i.test(f.name) || f.type === "text/csv")) {
      setDropError(files.length > 1 ? "Drop one file at a time." : `${f.name} is not a CSV file.`);
      return;
    }
    input.current.files = files;
    setDropError("");
    setFile(f);
  }

  function clear() {
    if (input.current) {
      input.current.value = "";
      input.current.focus();
    }
    setFile(null);
    setDropError("");
  }

  return (
    <form
      method="post"
      encType="multipart/form-data"
      className="space-y-5"
      aria-busy={pending}
      onSubmit={(e) => {
        e.preventDefault();
        if (pending || localError) return;
        // Include the button that was pressed (check or import) in the form data.
        const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null);
        setSending(String(data.get("intent")));
        startTransition(() => formAction(data));
      }}
    >
      <ol className="grid grid-cols-4 gap-1.5 text-[11px] font-semibold sm:text-xs">
        {STEPS.map((label, i) => (
          <li key={label} aria-current={i === step ? "step" : undefined} className={`min-w-0 border-t-2 pt-2 ${i <= step ? "border-accent-400 text-strong" : "border-line-soft text-muted"}`}>
            {i + 1}. {label}
          </li>
        ))}
      </ol>

      <div>
        <label htmlFor="file" className="label">CSV file</label>
        <div
          onDragOver={(e) => { e.preventDefault(); if (!pending) setDragging(true); }}
          onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false); }}
          onDrop={(e) => { e.preventDefault(); drop(e.dataTransfer.files); }}
          className={`rounded-xl border border-dashed p-4 text-center transition sm:p-6 ${dragging ? "border-accent-400 bg-accent-400/10" : "border-line"}`}
        >
          <Upload className="mx-auto size-6 text-accent-400" aria-hidden />
          <p className="mb-3 mt-2 text-sm text-muted">{dragging ? "Release to add the file" : "Drag a CSV file here, or choose one"}</p>
          <input
            ref={input} id="file" name="file" type="file" accept=".csv,text/csv" required disabled={pending} aria-describedby="file-help"
            onChange={(e) => { setFile(e.target.files?.[0] ?? null); setDropError(""); }}
            className="input cursor-pointer file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-ink-700 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-strong"
          />
        </div>
        <p id="file-help" className="mt-1.5 text-xs text-muted">CSV only (Excel: File, Save As, CSV). Up to 1 MB and {MAX_IMPORT_ROWS} clients per file.</p>
      </div>

      {file && (
        <div className="flex items-center gap-3 rounded-xl border border-line-soft px-3.5 py-2">
          <FileSpreadsheet className="size-5 shrink-0 text-accent-400" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="break-all text-sm font-semibold text-strong">{file.name}</p>
            <p className="text-xs text-muted">{size(file.size)}{current && s ? "" : " · not checked yet"}</p>
          </div>
          <button type="button" onClick={clear} disabled={pending} className="btn-ghost min-h-11 min-w-11 !px-2" aria-label="Remove file">
            <X className="size-4" aria-hidden />
          </button>
        </div>
      )}

      <div role="status" className="text-sm text-muted">
        {pending && (
          <p className="flex items-center gap-2">
            <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden />
            {sending === "import" ? "Importing clients. Keep this page open." : "Checking the file."}
          </p>
        )}
        {!pending && s && !done && <p className="sr-only">Check finished: {s.valid} ready to import, {s.duplicates} already exist, {s.errors.length} with problems.</p>}
      </div>

      {(localError || (current && state.error)) && (
        <p role="alert" className="break-words rounded-xl border border-bad/40 bg-bad/10 px-3.5 py-2.5 text-sm text-bad">{localError || state.error}</p>
      )}

      {s && (
        <div className="space-y-4 border-t border-line-soft pt-5 text-sm">
          <h3 className="display text-lg">{done ? "Import complete" : "Check result"}</h3>
          {done && (
            <p className="flex flex-wrap items-center gap-2 rounded-xl border border-ok/40 bg-ok/10 px-3.5 py-2.5 font-medium text-ok">
              <CheckCircle2 className="size-4 shrink-0" aria-hidden /> {clients(s.imported!)} imported.{" "}
              <Link href="/clients" className="inline-flex min-h-11 items-center text-accent-400 underline sm:min-h-0">View clients</Link>
            </p>
          )}
          <dl className="stat-strip grid-cols-2 sm:grid-cols-4">
            {([
              ["Rows in file", s.total, ""],
              done ? ["Imported", s.imported!, "!text-ok"] : ["Ready to import", s.valid, "!text-ok"],
              ["Already exist", s.duplicates, "!text-muted"],
              ["With problems", s.errors.length, s.errors.length ? "!text-bad" : "!text-muted"],
            ] as [string, number, string][]).map(([k, v, c]) => (
              <div key={k} className="min-w-0 p-3.5">
                <dt className="text-xs font-semibold text-muted">{k}</dt>
                <dd className={`figure mt-2 text-3xl leading-none ${c}`}>{v}</dd>
              </div>
            ))}
          </dl>

          {!done && s.preview && s.preview.length > 0 && (
            <div>
              <h4 className="mb-2 font-semibold text-strong">
                Ready to import <span className="font-normal text-muted">({s.valid > s.preview.length ? `first ${s.preview.length} of ${s.valid}` : s.valid})</span>
              </h4>
              <div tabIndex={0} role="region" aria-label="Preview of clients ready to import" className="max-h-96 overflow-auto rounded-xl border border-line-soft">
                <table className="w-full text-left">
                  <thead className="sticky top-0 bg-ink-800 text-xs text-muted">
                    <tr>
                      <th scope="col" className="px-3 py-2 font-semibold">Client</th>
                      <th scope="col" className="hidden px-3 py-2 font-semibold sm:table-cell">Assigned to</th>
                      <th scope="col" className="px-3 py-2 text-right font-semibold">Amount and first due</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-soft">
                    {s.preview.map((r, i) => (
                      <tr key={i} className="align-top">
                        <td className="break-words px-3 py-2 [overflow-wrap:anywhere]">
                          <span className="font-semibold text-strong">{r.name}</span>
                          <span className="block text-xs text-muted">{r.mobile}{r.business && ` · ${r.business}`}{r.stage === "lead" && " · Lead"}</span>
                        </td>
                        <td className="hidden px-3 py-2 text-muted sm:table-cell">{r.assignee}</td>
                        <td className="px-3 py-2 text-right">
                          <span className="whitespace-nowrap font-semibold tabular-nums text-strong">{formatINR(r.amount)}</span>
                          <span className="block text-xs text-muted">{r.billingType === "monthly" ? "Monthly" : "One-time"} · <span className="whitespace-nowrap">{formatDate(r.dueDate)}</span></span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {s.duplicates > 0 && (
            <p className="text-muted">{s.duplicates} {s.duplicates === 1 ? "row was" : "rows were"} skipped: same mobile and name as an existing client or an earlier row.</p>
          )}

          {s.errors.length > 0 && (
            <div className="rounded-xl border border-bad/40 p-3.5">
              <p className="mb-2 flex items-start gap-2 font-medium text-bad"><TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> Rows with problems are not imported. Fix them in your file, then choose it again.</p>
              <ul tabIndex={0} aria-label="Rows with problems" className="max-h-48 divide-y divide-line-soft overflow-auto break-words text-muted [overflow-wrap:anywhere]">
                {s.errors.map((er, i) => <li key={i} className="py-1.5">Line {er.line}: {er.message}</li>)}
              </ul>
            </div>
          )}
          {!done && s.valid === 0 && <p className="font-medium text-strong">There are no new clients to import from this file.</p>}
        </div>
      )}

      {done ? (
        <button type="button" onClick={clear} className="btn-ghost max-sm:min-h-11 max-sm:w-full">Import another file</button>
      ) : (
        <div className="space-y-2">
          {canImport && <p className="text-sm text-muted">Confirm to add {clients(s.valid)} from this file.</p>}
          <div className="flex flex-wrap gap-3">
            <button type="submit" name="intent" value="check" disabled={pending || !file || !!localError} className={`${canImport ? "btn-ghost" : "btn-primary"} max-sm:min-h-11 max-sm:w-full`}>
              {canImport ? "Check again" : "Check file"}
            </button>
            {canImport && (
              <button type="submit" name="intent" value="import" disabled={pending || !!localError} className="btn-primary max-sm:min-h-11 max-sm:w-full">
                Import {clients(s.valid)}
              </button>
            )}
          </div>
        </div>
      )}
    </form>
  );
}
