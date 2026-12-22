import Link from "next/link";
import { Download, FileDown, Pencil, Plus, Receipt } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { listClients, listPayments, listUsers } from "@/lib/db";
import { canViewClient, isManager } from "@/lib/permissions";
import { dateIST, formatDateTime, formatINR } from "@/lib/utils";
import { CountText } from "@/components/Motion";
import { ConfirmForm } from "@/components/ConfirmForm";
import {
  Badge, Empty, ErrorBanner, PageHeader, Pagination, SortTh, TableWrap, paginate, sortRows,
} from "@/components/ui";
import { unvoidPaymentAction, voidPaymentAction } from "./actions";

export const metadata = { title: "Payments" };

type Search = { clientId?: string; from?: string; to?: string; page?: string; error?: string; sort?: string; dir?: string };

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const user = await requireUser();
  const [clients, payments, users] = await Promise.all([listClients(), listPayments(), listUsers()]);
  const visibleIds = new Set(clients.filter((c) => canViewClient(user, c)).map((c) => c.id));
  const nameOf = new Map(users.map((u) => [u.id, u.name]));
  const manager = isManager(user);

  const filtered = payments
    .filter((p) => visibleIds.has(p.clientId))
    .filter((p) => !sp.clientId || p.clientId === sp.clientId)
    .filter((p) => !sp.from || dateIST(p.paidAt) >= sp.from)
    .filter((p) => !sp.to || dateIST(p.paidAt) <= sp.to);

  const rows = sortRows(filtered, sp.sort ?? "date", sp.dir ?? "desc", {
    date: (r) => r.paidAt,
    amount: (r) => r.amount,
    client: (r) => r.clientName.toLowerCase(),
  });

  const validTotal = filtered.filter((p) => p.status === "valid").reduce((s, p) => s + p.amount, 0);
  const validCount = filtered.filter((x) => x.status === "valid").length;
  const voidCount = filtered.length - validCount;
  const avg = validCount ? validTotal / validCount : 0;
  const p = paginate(rows, Number(sp.page) || 1);
  const params = { clientId: sp.clientId, from: sp.from, to: sp.to, sort: sp.sort, dir: sp.dir };
  const sortProps = { basePath: "/payments", params, sort: sp.sort ?? "date", dir: sp.dir ?? "desc" };

  // `compact` is the desktop table (icon buttons); the phone cards show words and 44px targets.
  const rowActions = (pay: (typeof rows)[number], compact = false) => {
    const size = compact ? "size-8 justify-center" : "min-h-11 gap-1.5 px-3 text-xs";
    const link = `inline-flex items-center rounded-lg font-semibold text-muted transition hover:bg-ink-700 hover:text-accent-400 ${size}`;
    const textButton = `inline-flex items-center rounded-lg font-semibold text-xs transition ${compact ? "h-8 px-2" : "min-h-11 px-3"}`;
    const icon = (Icon: typeof Receipt, text: string) => (
      <>
        <Icon className="size-4" aria-hidden />
        <span className={compact ? "sr-only" : undefined}>{text}</span>
      </>
    );
    return (
      <div className={`flex items-center gap-0.5 ${compact ? "justify-end" : "flex-wrap"}`}>
        <Link href={`/payments/${pay.id}/receipt`} className={link} title={compact ? "Receipt" : undefined}>
          {icon(Receipt, "Receipt")}
        </Link>
        <a href={`/api/invoice/payment/${pay.id}`} className={link} title={compact ? "Invoice PDF" : undefined}>
          {icon(FileDown, "PDF")}
        </a>
        {manager && pay.status === "valid" && (
          <Link href={`/payments/${pay.id}/edit`} className={link} title={compact ? "Edit" : undefined}>
            {icon(Pencil, "Edit")}
          </Link>
        )}
        {manager && pay.status === "valid" && (
          <ConfirmForm
            action={voidPaymentAction}
            confirmMessage="The payment stays in the history but no longer counts toward the client's balance."
            label="Void"
            confirmLabel="Void payment"
            className={`${textButton} text-bad hover:bg-bad/15`}
            dialogFields={
              <>
                <label htmlFor={`reason-${pay.id}${compact ? "-row" : ""}`} className="label">Reason (required)</label>
                <input id={`reason-${pay.id}${compact ? "-row" : ""}`} name="reason" required maxLength={300} className="input" />
              </>
            }
          >
            <input type="hidden" name="id" value={pay.id} />
          </ConfirmForm>
        )}
        {manager && pay.status === "void" && (
          <ConfirmForm
            action={unvoidPaymentAction}
            confirmMessage={`Make this payment count again? It will be added back to the client's received amount.${pay.voidReason ? ` (It was voided because: ${pay.voidReason})` : ""}`}
            label="Restore"
            confirmLabel="Restore payment"
            className={`${textButton} text-ok hover:bg-ok/15`}
          >
            <input type="hidden" name="id" value={pay.id} />
          </ConfirmForm>
        )}
      </div>
    );
  };

  return (
    <>
      <PageHeader
        title="Payments"
        subtitle="Every rupee received, with receipts and invoices"
        actions={
          <>
            {manager && <a href="/api/export/payments" className="btn-ghost max-sm:min-h-11"><Download className="size-4" aria-hidden /> Export CSV</a>}
            <Link href="/payments/new" className="btn-primary max-sm:min-h-11"><Plus className="size-4" aria-hidden /> Add payment</Link>
          </>
        }
      />
      <ErrorBanner message={sp.error} />

      <section className="stat-strip mb-6 grid-cols-3 lg:grid-cols-[1.7fr_1fr_1fr_1fr]" aria-label="Payments summary">
        <div className="col-span-3 p-5 sm:p-6 lg:col-span-1">
          <p className="eyebrow">Received in this view</p>
          <p className="figure mt-3 break-words text-4xl leading-none sm:text-5xl"><CountText text={formatINR(validTotal)} /></p>
        </div>
        {[
          { k: "Valid payments", v: String(validCount), c: "" },
          { k: "Average payment", v: formatINR(Math.round(avg)), c: "" },
          { k: "Voided", v: String(voidCount), c: voidCount ? "!text-bad" : "" },
        ].map(({ k, v, c }) => (
          <div key={k} className="flex min-w-0 flex-col justify-between gap-3 p-3 sm:p-6">
            <p className="text-xs font-semibold text-muted">{k}</p>
            <p className={`figure break-words text-lg leading-none sm:text-2xl ${c}`}><CountText text={v} /></p>
          </div>
        ))}
      </section>

      <form className="card mb-6 grid grid-cols-2 items-end gap-3 p-4 lg:grid-cols-[minmax(0,1fr)_11rem_11rem_auto]" aria-label="Filter payments">
        <div className="col-span-2 min-w-0 lg:col-span-1">
          <label htmlFor="clientId" className="label">Client</label>
          <select id="clientId" name="clientId" defaultValue={sp.clientId ?? ""} className="input">
            <option value="">All clients</option>
            {clients.filter((c) => visibleIds.has(c.id)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div className="min-w-0"><label htmlFor="from" className="label">From</label><input id="from" name="from" type="date" defaultValue={sp.from} className="input min-w-0" /></div>
        <div className="min-w-0"><label htmlFor="to" className="label">To</label><input id="to" name="to" type="date" defaultValue={sp.to} className="input min-w-0" /></div>
        <button type="submit" className="btn-ghost col-span-2 min-h-11 lg:col-span-1">Filter</button>
      </form>

      {p.rows.length === 0 ? (
        <div className="card"><Empty title="No payments found" hint="Payments you record will appear here." action={<Link href="/payments/new" className="btn-primary max-sm:min-h-11"><Plus className="size-4" aria-hidden /> Add payment</Link>} /></div>
      ) : (
        <>
          <ul className="space-y-3 md:hidden">
            {p.rows.map((pay) => {
              const voided = pay.status === "void";
              return (
                <li key={pay.id} className={`card p-4 ${voided ? "!border-bad/40" : ""}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link href={`/clients/${pay.clientId}`} className="block truncate font-semibold text-strong hover:text-accent-400">{pay.clientName}</Link>
                      <p className="text-xs text-muted">{formatDateTime(pay.paidAt)}</p>
                    </div>
                    <p className={`figure shrink-0 text-xl ${voided ? "!text-muted line-through" : ""}`}>{formatINR(pay.amount)}</p>
                  </div>
                  <div className="mt-3 flex items-start justify-between gap-3 text-sm text-muted">
                    <p className="min-w-0 break-words">{pay.method}{pay.upiName ? ` · ${pay.upiName}` : ""}{pay.upiId ? ` · ${pay.upiId}` : ""}</p>
                    <Badge value={pay.status} />
                  </div>
                  {voided && pay.voidReason && <p className="mt-1 break-words text-xs text-bad">Voided: {pay.voidReason}</p>}
                  <div className="mt-3 border-t border-line-soft pt-2">{rowActions(pay)}</div>
                </li>
              );
            })}
          </ul>

          <div className="hidden md:block">
            <TableWrap>
              <thead><tr>
                <SortTh label="Date & time" field="date" {...sortProps} />
                <SortTh label="Client" field="client" {...sortProps} />
                <SortTh label="Amount" field="amount" {...sortProps} />
                <th className="th">Method</th>
                <th className="th hidden 2xl:table-cell">Recorded by</th>
                <th className="th">Status</th>
                <th className="th sticky right-0 bg-ink-800 !text-right">Actions</th>
              </tr></thead>
              <tbody className="divide-y divide-line-soft">
                {p.rows.map((pay) => {
                  const voided = pay.status === "void";
                  return (
                    <tr key={pay.id} className={`group ${voided ? "bg-bad/5" : ""}`}>
                      <td className="td !whitespace-normal !px-3 text-muted"><span className="block w-28">{formatDateTime(pay.paidAt)}</span></td>
                      <td className="td !px-3">
                        <Link href={`/clients/${pay.clientId}`} className="flex items-center gap-2.5 font-semibold text-strong hover:text-accent-400">
                          <span className="avatar size-8" aria-hidden>{pay.clientName.slice(0, 1).toUpperCase()}</span>
                          <span className="block max-w-44 truncate" title={pay.clientName}>{pay.clientName}</span>
                        </Link>
                        {voided && pay.voidReason && <p className="mt-1 max-w-52 truncate text-xs text-bad" title={pay.voidReason}>Voided: {pay.voidReason}</p>}
                      </td>
                      <td className={`td figure !px-3 text-base ${voided ? "!text-muted line-through" : ""}`}>{formatINR(pay.amount)}</td>
                      <td className="td !px-3">
                        <span className="block font-medium text-strong">{pay.method}</span>
                        {pay.upiName && (
                          <span className="block max-w-40 truncate text-xs text-muted" title={`${pay.upiName}${pay.upiId ? ` · ${pay.upiId}` : ""}`}>
                            {pay.upiName}{pay.upiId ? ` · ${pay.upiId}` : ""}
                          </span>
                        )}
                      </td>
                      <td className="td hidden !px-3 2xl:table-cell">{nameOf.get(pay.recordedBy) ?? "-"}</td>
                      <td className="td !px-3"><Badge value={pay.status} /></td>
                      <td className={`td sticky right-0 border-l border-line-soft !px-2 ${voided ? "bg-[color-mix(in_srgb,var(--bad)_5%,var(--ink-800))]" : "bg-ink-800 group-hover:bg-ink-850"}`}>
                        {rowActions(pay, true)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </TableWrap>
          </div>
        </>
      )}
      <Pagination current={p.current} pages={p.pages} total={p.total} basePath="/payments" params={params} />
    </>
  );
}
