import Link from "next/link";
import { notFound } from "next/navigation";
import { FileDown, Pencil } from "lucide-react";
import { AutoDownload } from "@/components/AutoDownload";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { invoiceNumber } from "@/lib/invoice-number";
import { getClient, getPayment, listClients, listPayments, listUsers } from "@/lib/db";
import { summaryAtPayment } from "@/lib/finance";
import { canViewClient, isManager } from "@/lib/permissions";
import { displayStaffName, formatDateTime, formatINR } from "@/lib/utils";
import { PrintButton } from "@/components/PrintButton";
import { ServiceTerms } from "@/components/Terms";
import { Badge, PageHeader } from "@/components/ui";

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
      <div className="print:hidden">
        <PageHeader
          title="Payment receipt"
          actions={
            <>
              {isManager(user) && payment.status === "valid" && (
                <Link href={`/payments/${payment.id}/edit`} className="btn-ghost max-sm:min-h-11">
                  <Pencil className="size-4" aria-hidden /> Edit
                </Link>
              )}
              <span className="contents max-sm:[&>button]:min-h-11"><PrintButton /></span>
              <a href={`/api/invoice/payment/${payment.id}`} className="btn-primary max-sm:min-h-11">
                <FileDown className="size-4" aria-hidden /> Download invoice PDF
              </a>
            </>
          }
        />
      </div>
      <article className="card p-5 sm:p-10 print:border-0 print:bg-white print:p-0 print:text-black print:shadow-none print:before:hidden print:[&_.badge]:border-black print:[&_.badge]:bg-white print:[&_.badge]:text-black">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-accent-700 pb-6 print:border-black">
          <div className="min-w-0">
            <p className="display break-words text-xl sm:text-2xl print:text-black">{settings.businessName.toUpperCase()}</p>
            <p className="eyebrow mt-2 print:text-black">Payment receipt</p>
          </div>
          <div className="min-w-0 text-right text-sm">
            <p className="break-words font-semibold text-strong">{invoiceNumber(payment, payments, settings.invoicePrefix)}</p>
            <p className="mb-2 break-words text-xs text-muted">{payment.id}</p>
            <Badge value={payment.status} />
          </div>
        </header>
        <div className="border-b border-line-soft py-7 print:border-black/20">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">Amount received</p>
          <p className={`figure mt-2 break-words text-4xl leading-none sm:text-5xl print:text-black ${payment.status === "void" ? "line-through" : ""}`}>{formatINR(payment.amount)}</p>
        </div>
        <dl className="divide-y divide-line-soft text-sm print:divide-black/15">
          {rows.filter(([k]) => k !== "Amount received").map(([k, v]) => (
            <div key={k} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-baseline gap-4 py-3 print:break-inside-avoid">
              <dt className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted">{k}</dt>
              <dd className="break-words text-right font-medium text-strong">{v}</dd>
            </div>
          ))}
        </dl>
        {payment.editedAt && (
          <p className="mt-4 text-xs text-muted">
            Edited by {displayStaffName(users.find((u) => u.id === payment.editedBy), settings.businessName)} on {formatDateTime(payment.editedAt)}.
          </p>
        )}
        {payment.status === "void" && (
          <p className="mt-4 rounded-xl border border-bad/40 bg-bad/10 p-3 text-sm text-bad print:border-black print:bg-white print:text-black">
            This payment was voided: {payment.voidReason}
          </p>
        )}
        <p className="mt-6 border-t border-line-soft pt-5 text-sm text-body print:border-black/20 print:text-black">
          <b className="text-strong">Refund policy:</b> {settings.refundPolicy}
        </p>
        <ServiceTerms settings={settings} />
        <p className="display mt-8 border-t border-line-soft pt-5 text-center text-sm print:border-black/20">Thank you for your business.</p>
      </article>
    </div>
  );
}
