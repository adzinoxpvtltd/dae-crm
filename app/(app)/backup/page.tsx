import { Download, History, ShieldCheck } from "lucide-react";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { PageHeader, SectionTitle } from "@/components/ui";

export const metadata = { title: "Backup" };

export default async function BackupPage() {
  const user = await requireUser();
  if (user.role !== "owner") redirect("/dashboard");
  return (
    <>
      <PageHeader title="Backup" subtitle="Data protection: keep your own copy of your records" />
      <section className="card mb-4 p-6 sm:p-8" aria-labelledby="dl">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-xl min-w-0">
            <p className="eyebrow">Manual download only</p>
            <h2 id="dl" className="display mt-3 text-2xl">Download a backup</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              The CRM does not create backups on a schedule. A backup exists only when you download it here. A weekly habit is a sensible minimum.
            </p>
          </div>
          <a href="/api/backup" className="btn-primary min-h-12 px-6"><Download className="size-5" aria-hidden /> Download backup (.zip)</a>
        </div>
      </section>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section className="card min-w-0 p-6" aria-labelledby="inside">
          <h2 id="inside" className="display mb-3 text-lg">What the ZIP contains</h2>
          <ul className="divide-y divide-line-soft text-sm">
            {[
              ["Users.csv", "Accounts, without password hashes"],
              ["Clients.csv", "Client records and billing terms"],
              ["Payments.csv", "Payments, including voided ones"],
              ["Reminders.csv", "Reminder requests and their status"],
              ["Notes.csv", "Client notes, links and follow-ups"],
              ["AuditLog.csv", "Activity log"],
              ["Settings.csv", "Business details and invoice terms"],
              ["README.txt", "Date of the backup"],
            ].map(([file, what]) => (
              <li key={file} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2.5">
                <span className="font-semibold text-strong">{file}</span>
                <span className="text-muted">{what}</span>
              </li>
            ))}
          </ul>
        </section>

        <div className="grid min-w-0 gap-4">
          <section className="card p-6">
            <SectionTitle icon={ShieldCheck} title="Handle with care" />
            <p className="text-sm leading-relaxed text-muted">
              Password hashes are excluded. The files still hold client and payment details and are not encrypted, so store them somewhere private.
              The CRM has no one-click restore from this ZIP.
            </p>
          </section>
          <section className="card p-6">
            <SectionTitle icon={History} title="Version history in Google Sheets" hint="Kept by Google, not by this CRM." />
            <p className="text-sm leading-relaxed text-muted">
              In your spreadsheet open <b className="text-strong">File, Version history, See version history</b> to go back to an older version,
              or use <b className="text-strong">File, Make a copy</b> for a copy in your own Drive.
            </p>
          </section>
        </div>
      </div>
    </>
  );
}
