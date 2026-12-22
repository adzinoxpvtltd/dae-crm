import { Clock, DatabaseBackup, Download, FileArchive, History, ShieldCheck } from "lucide-react";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { PageHeader, SectionTitle } from "@/components/ui";

export const metadata = { title: "Backup" };

export default async function BackupPage() {
  const user = await requireUser();
  if (user.role !== "owner") redirect("/dashboard");
  return (
    <>
      <PageHeader title="Backup" subtitle="Keep a copy of all your data outside Google Sheets" />
      <section className="card relative mb-6 overflow-hidden p-6 sm:p-8">
        <div aria-hidden className="sheen" />
        <div aria-hidden className="float-slow pointer-events-none absolute -right-16 -top-24 size-72 rounded-full bg-accent-500/25 blur-[90px]" />
        <div aria-hidden className="float-slow pointer-events-none absolute -bottom-24 left-1/3 size-64 rounded-full bg-violet/20 blur-[90px]" style={{ animationDelay: "-5s" }} />
        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div className="flex max-w-2xl items-start gap-5">
            <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-[image:var(--brand-grad)] text-white shadow-[0_14px_34px_-10px_rgb(76_99_255/0.9)]"><DatabaseBackup className="size-7" aria-hidden /></span>
            <div>
              <p className="eyebrow">Recommended weekly</p>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-strong">Download a backup</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                A ZIP file with one CSV for every sheet: users, clients, payments, reminders, notes and the activity log. Open the CSVs in Excel.
                Password hashes are not included.
              </p>
            </div>
          </div>
          <a href="/api/backup" className="btn-primary min-h-12 px-6 text-base"><Download className="size-5" aria-hidden /> Download backup (.zip)</a>
        </div>
        <ul className="relative mt-8 grid gap-3 sm:grid-cols-3">
          {[
            [FileArchive, "One CSV per sheet", "Easy to open in Excel or Google Sheets"],
            [ShieldCheck, "Passwords excluded", "Hashes never leave the system"],
            [Clock, "Keep it weekly", "Save it in Google Drive or on your computer"],
          ].map(([Icon, t, d]) => {
            const I = Icon as typeof Clock;
            return (
              <li key={t as string} className="flex items-start gap-3 rounded-2xl border border-line-soft bg-ink-900/40 px-4 py-3.5 backdrop-blur">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-500/15 text-accent-400 ring-1 ring-accent-500/25"><I className="size-[18px]" aria-hidden /></span>
                <div><p className="text-sm font-bold text-strong">{t as string}</p><p className="text-xs text-muted">{d as string}</p></div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="card max-w-3xl p-6 sm:p-7">
        <SectionTitle icon={History} title="Automatic history from Google" hint="A second safety net that is already on." />
        <p className="text-sm leading-relaxed text-muted">
          Google Sheets already keeps every change. In your spreadsheet open <b className="text-strong">File, Version history, See version history</b>
          to go back to an older version, and use <b className="text-strong">File, Make a copy</b> for a full copy in your own Drive.
        </p>
      </section>
    </>
  );
}
