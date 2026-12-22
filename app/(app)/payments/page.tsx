import Link from "next/link";
import { Banknote, Download, FileDown, Plus, Receipt, Ban } from "lucide-react";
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

  const rowActions = (pay: (typeof rows)[number]) => (
    <div className="flex items-center gap-1.5 max-md:flex-wrap">
      <Link href={`/payments/${pay.id}/receipt`} className="rounded-lg px-2 py-1 text-xs font-semibold text-accent-400 transition hover:bg-accent-500/15">Receipt</Link>
      <a href={`/api/invoice/payment/${pay.id}`} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-accent-400 transition hover:bg-accent-500/15">
        <FileDown className="size-3.5" aria-hidden /> PDF
      </a>
      {manager && pay.status === "valid" && (
        <Link href={`/payments/${pay.id}/edit`} className="rounded-lg px-2 py-1 text-xs font-semibold text-accent-400 transition hover:bg-accent-500/15">Edit</Link>
      )}
      {manager && pay.status === "valid" && (
        <ConfirmForm
          action={voidPaymentAction}
          confirmMessage="The payment stays in the history but no longer counts toward the client's balance."
          label="Void"
          confirmLabel="Void payment"
          className="rounded-lg px-2 py-1 text-xs font-semibold text-bad transition hover:bg-bad/15"
          dialogFields={
            <>
              <label htmlFor={`reason-${pay.id}`} className="label">Reason (required)</label>
              <input id={`reason-${pay.id}`} name="reason" required maxLength={300} className="input" />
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
          className="rounded-lg px-2 py-1 text-xs font-semibold text-ok transition hover:bg-ok/15"
        >
          <input type="hidden" name="id" value={pay.id} />
        </ConfirmForm>
      )}
    </div>
  );

  return (
    <>
      <PageHeader
        title="Payments"
        subtitle="Every rupee received, with receipts and invoices"
        actions={
          <>
            {manager && <a href="/api/export/payments" className="btn-ghost"><Download className="size-4" aria-hidden /> Export CSV</a>}
            <Link href="/payments/new" className="btn-primary"><Plus className="size-4" aria-hidden /> Add payment</Link>
          </>
        }
      />
      <ErrorBanner message={sp.error} />

      <section className="card relative mb-6 overflow-hidden p-6 sm:p-7" aria-label="Payments summary">
        <div aria-hidden className="sheen" />
        <div aria-hidden className="float-slow pointer-events-none absolute -right-16 -top-24 size-72 rounded-full bg-ok/15 blur-[90px]" />
        <div aria-hidden className="float-slow pointer-events-none absolute -bottom-24 left-1/3 size-64 rounded-full bg-accent-500/20 blur-[90px]" style={{ animationDelay: "-5s" }} />
        <div className="relative grid gap-4 sm:grid-cols-3 xl:grid-cols-[1.3fr_1fr_1fr_1fr] xl:items-center">
          <div className="sm:col-span-3 xl:col-span-1">
            <p className="eyebrow">Received in this view</p>
            <p className="mt-2 text-4xl font-extrabold leading-none tracking-tight text-strong sm:text-5xl"><CountText text={formatINR(validTotal)} /></p>
          </div>
          {[
            { k: "Valid payments", v: String(validCount), icon: Receipt, c: "text-accent-400 bg-accent-500/15 ring-accent-500/25" },
            { k: "Average payment", v: formatINR(Math.round(avg)), icon: Banknote, c: "text-ok bg-ok/15 ring-ok/25" },
            { k: "Voided", v: String(voidCount), icon: Ban, c: voidCount ? "text-bad bg-bad/15 ring-bad/25" : "text-muted bg-ink-700 ring-line" },
          ].map(({ k, v, icon: Icon, c }) => (
            <div key={k} className="flex items-center gap-3 rounded-2xl border border-line-soft bg-ink-900/40 px-4 py-3 backdrop-blur">
              <span className={`grid size-10 shrink-0 place-items-center rounded-xl ring-1 ${c}`}><Icon className="size-[18px]" aria-hidden /></span>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">{k}</p>
                <p className="truncate text-lg font-extrabold tracking-tight text-strong"><CountText text={v} /></p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <form className="card mb-6 grid gap-3 p-4 sm:grid-cols-[1fr_160px_160px_auto]">
        <div>
          <label htmlFor="clientId" className="sr-only">Client</label>
          <select id="clientId" name="clientId" defaultValue={sp.clientId ?? ""} className="input">
            <option value="">All clients</option>
            {clients.filter((c) => visibleIds.has(c.id)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div><label htmlFor="from" className="sr-only">From date</label><input id="from" name="from" type="date" defaultValue={sp.from} className="input" /></div>
        <div><label htmlFor="to" className="sr-only">To date</label><input id="to" name="to" type="date" defaultValue={sp.to} className="input" /></div>
        <button type="submit" className="btn-ghost">Filter</button>
      </form>

      {p.rows.length === 0 ? (
        <div className="card"><Empty title="No payments found" hint="Payments you record will appear here." action={<Link href="/payments/new" className="btn-primary"><Plus className="size-4" aria-hidden /> Add payment</Link>} /></div>
      ) : (
        <>
          <ul className="space-y-3 md:hidden">
            {p.rows.map((pay) => (
              <li key={pay.id} className="card card-hover p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/clients/${pay.clientId}`} className="block truncate font-semibold text-strong hover:text-accent-400">{pay.clientName}</Link>
                    <p className="text-xs text-muted">{formatDateTime(pay.paidAt)}</p>
                  </div>
                  <p className="text-lg font-bold text-ok">{formatINR(pay.amount)}</p>
                </div>
                <p className="mt-2 text-sm text-muted">
                  {pay.method}{pay.upiName ? ` · ${pay.upiName}` : ""}{pay.upiId ? ` · ${pay.upiId}` : ""} <Badge value={pay.status} />
                </p>
                <div className="mt-3 border-t border-line pt-3 text-sm">{rowActions(pay)}</div>
              </li>
            ))}
          </ul>

          <div className="hidden md:block">
            <TableWrap>
              <thead><tr>
                <SortTh label="Date & time" field="date" {...sortProps} />
                <SortTh label="Client" field="client" {...sortProps} />
                <SortTh label="Amount" field="amount" {...sortProps} />
                <th className="th hidden 2xl:table-cell">Method</th><th className="th">Method / UPI</th><th className="th hidden 2xl:table-cell">Recorded by</th>
                <th className="th">Status</th><th className="th">Actions</th>
              </tr></thead>
              <tbody className="divide-y divide-line-soft">
                {p.rows.map((pay) => (
                  <tr key={pay.id}>
                    <td className="td">{formatDateTime(pay.paidAt)}</td>
                    <td className="td"><Link href={`/clients/${pay.clientId}`} className="inline-flex items-center gap-2.5 font-semibold text-strong hover:text-accent-400">
                      <span className="grid size-8 place-items-center rounded-lg bg-accent-500/15 text-xs font-extrabold text-accent-400 ring-1 ring-accent-500/25">{pay.clientName.slice(0, 1).toUpperCase()}</span>{pay.clientName}</Link></td>
                    <td className={`td text-base font-extrabold tracking-tight ${pay.status === "valid" ? "text-ok" : "text-muted line-through"}`}>{formatINR(pay.amount)}</td>
                    <td className="td hidden 2xl:table-cell">{pay.method}</td>
                    <td className="td"><span className="mr-2 rounded-md border border-line bg-ink-700/60 px-1.5 py-0.5 text-[11px] font-semibold text-muted">{pay.method}</span>{pay.upiName ? `${pay.upiName}${pay.upiId ? ` · ${pay.upiId}` : ""}` : ""}</td>
                    <td className="td hidden 2xl:table-cell">{nameOf.get(pay.recordedBy) ?? "-"}</td>
                    <td className="td"><Badge value={pay.status} /></td>
                    <td className="td">{rowActions(pay)}</td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          </div>
        </>
      )}
      <Pagination current={p.current} pages={p.pages} total={p.total} basePath="/payments" params={params} />
    </>
  );
}
