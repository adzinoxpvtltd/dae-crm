import { notFound } from "next/navigation";
import { FileDown } from "lucide-react";
import { AutoDownload } from "@/components/AutoDownload";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { invoiceNumber } from "@/lib/invoice-number";
import { getClient, getPayment, listClients, listPayments, listUsers } from "@/lib/db";
import { summaryAtPayment } from "@/lib/finance";
import { canViewClient } from "@/lib/permissions";
import { displayStaffName, formatDateTime, formatINR } from "@/lib/utils";
import { PrintButton } from "@/components/PrintButton";
import { ServiceTerms } from "@/components/Terms";
import { Badge } from "@/components/ui";

export default async function ReceiptPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const { id } = await params;
  const { saved } = await searchParams;
  const user = await requireUser();
  const [payments, clients, users, settings] = await Promise.all([listPayments(), listClients(), listUsers(), getSettings()]);
  const payment = payments.find((p) => p.id === id);
  if (!payment) notFound();
  const client = clients.find((c) => c.id === payment.clientId);
  if (!client || !canViewClient(user, client)) notFound();

  const s = summaryAtPayment(client, payments, payment); // same balance as the invoice PDF
  const recorder = displayStaffName(users.find((u) => u.id === payment.recordedBy), settings.businessName);

  const rows: [string, string][] = [
    ["Client", `${client.name} (${client.id})`],
    ["Mobile", client.mobile],
    ["Amount received", formatINR(payment.amount)],
    ["Payment date & time", formatDateTime(payment.paidAt)],
    ["Method", payment.method],
    ...(payment.upiName ? ([["UPI payer name", payment.upiName]] as [string, string][]) : []),
    ...(payment.upiId ? ([["UPI ID", payment.upiId]] as [string, string][]) : []),
    ...(payment.reference ? ([["Reference", payment.reference]] as [string, string][]) : []),
    ["Recorded by", recorder],
    ["Balance after this payment", formatINR(s.outstanding)],
  ];

  return (
    <div className="mx-auto max-w-2xl">
      {saved === "1" && payment.status === "valid" && (
        <>
          <AutoDownload href={`/api/invoice/payment/${payment.id}`} />
          <p role="status" className="mb-4 rounded-xl border border-ok/40 bg-ok/10 px-3.5 py-2.5 text-sm text-ok print:hidden">
            Payment saved. The invoice PDF is downloading. If it did not start, use the button below.
          </p>
        </>
      )}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <h1 className="text-3xl font-extrabold tracking-tight text-strong">Payment receipt</h1>
        <div className="flex flex-wrap gap-2">
          <a href={`/api/invoice/payment/${payment.id}`} className="btn-primary">
            <FileDown className="size-4" aria-hidden /> Download invoice PDF
          </a>
          <PrintButton />
        </div>
      </div>
      <article className="card relative overflow-hidden p-6 sm:p-8 print:border-0 print:bg-white print:text-black print:shadow-none">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 size-60 rounded-full bg-accent-500/20 blur-[80px] print:hidden" />
        <header className="relative mb-6 flex items-start justify-between border-b border-line-soft pb-5 print:border-black/20">
          <div>
            <p className="text-lg font-extrabold tracking-tight text-gradient print:text-black">{settings.businessName.toUpperCase()}</p>
            <p className="text-xs text-muted">Payment receipt</p>
          </div>
          <div className="text-right text-sm">
            <p className="font-medium">{invoiceNumber(payment, payments, settings.invoicePrefix)}</p>
            <p className="text-xs text-muted">{payment.id}</p>
            <Badge value={payment.status} />
          </div>
        </header>
        <div className="relative mb-6 rounded-2xl border border-ok/25 bg-ok/10 px-5 py-4 print:border-black/20 print:bg-white">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Amount received</p>
          <p className="mt-1 text-4xl font-extrabold tracking-tight text-ok print:text-black">{formatINR(payment.amount)}</p>
        </div>
        <dl className="grid grid-cols-[150px_1fr] gap-y-3 text-sm">
          {rows.filter(([k]) => k !== "Amount received").map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted pt-0.5">{k}</dt>
              <dd className="font-medium">{v}</dd>
            </div>
          ))}
        </dl>
        {payment.editedAt && (
          <p className="mt-4 text-xs text-muted">
            Edited by {displayStaffName(users.find((u) => u.id === payment.editedBy), settings.businessName)} on {formatDateTime(payment.editedAt)}.
          </p>
        )}
        {payment.status === "void" && (
          <p className="mt-4 rounded-xl border border-bad/40 bg-bad/10 p-3 text-sm text-bad">
            This payment was voided: {payment.voidReason}
          </p>
        )}
        <p className="mt-6 rounded-xl border border-line-soft bg-ink-900/50 px-3.5 py-2.5 text-sm text-body">
          <b className="text-strong">Refund policy:</b> {settings.refundPolicy}
        </p>
        <ServiceTerms settings={settings} />
        <p className="mt-6 text-xs text-muted">Thank you for your business.</p>
      </article>
    </div>
  );
}
