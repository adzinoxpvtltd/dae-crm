import { Columns3, Download, Upload } from "lucide-react";
import { requireManager } from "@/lib/auth";
import { ImportForm } from "@/components/ImportForm";
import { PageHeader, SectionTitle } from "@/components/ui";
import { importClientsAction } from "./actions";

export const metadata = { title: "Import clients" };

const COLUMNS: [string, string][] = [
  ["name *", "Client name"],
  ["mobile *", "10-digit Indian mobile number"],
  ["first_due_date *", "2026-12-05 or 05-12-2026. For monthly clients this day repeats every month"],
  ["billing_type", "monthly or one-time (if empty: monthly when monthly_amount is filled)"],
  ["monthly_amount / total_amount", "Fill monthly_amount for monthly clients, total_amount for one-time"],
  ["setup_date", "2026-11-20 or 2026-11-20 11:30 (empty: first due date)"],
  ["assigned_to_email", "Email of an active team member (empty: you)"],
  ["stage", "active or lead (empty: active)"],
  ["whatsapp, email, business, service, gst_number, notes", "Optional. service is the course / plan name; empty means Meta Ads Course"],
];

export default async function ImportClientsPage() {
  await requireManager();
  return (
    <>
      <PageHeader
        title="Import clients"
        subtitle="Add many clients at once from a CSV file"
        actions={<a href="/api/templates/clients" className="btn-ghost max-sm:min-h-11"><Download className="size-4" aria-hidden /> Download template</a>}
      />
      <div className="grid items-start gap-4 lg:grid-cols-[1.2fr_1fr]">
        <section className="card min-w-0 p-5 sm:p-7">
          <SectionTitle icon={Upload} title="Upload" hint="Check the file first, then import." />
          <ImportForm action={importClientsAction} />
          <p className="mt-4 text-xs text-muted">Clients that already exist (same mobile and name) are skipped. Check the file first, then import.</p>
        </section>
        <section className="card min-w-0 p-5 sm:p-7">
          <SectionTitle icon={Columns3} title="Columns" hint="Fields marked * are required." />
          <dl className="divide-y divide-line-soft text-sm">
            {COLUMNS.map(([k, v]) => (
              <div key={k} className="py-2.5"><dt className="break-words font-mono text-xs font-bold text-strong">{k}</dt><dd className="mt-1 text-muted">{v}</dd></div>
            ))}
          </dl>
        </section>
      </div>
    </>
  );
}
