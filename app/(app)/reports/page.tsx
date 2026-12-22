import Link from "next/link";
import { Download } from "lucide-react";
import { requireManager } from "@/lib/auth";
import { listClients, listPayments } from "@/lib/db";
import { expectedForMonth } from "@/lib/finance";
import {
  dateIST, formatDate, formatDateTime, formatINR, formatMonth, lastMonths, monthRange, round2, todayIST,
} from "@/lib/utils";
import { Donut, GroupedBars } from "@/components/Charts";
import { CountText } from "@/components/Motion";
import { PrintButton } from "@/components/PrintButton";
import { Empty, PageHeader, TableWrap } from "@/components/ui";

export const metadata = { title: "Revenue reports" };

type Search = { preset?: string; from?: string; to?: string };

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const METHOD_COLORS: Record<string, string> = {
  UPI: "var(--accent-400)", "Bank Transfer": "var(--ok)", Cash: "var(--info)", Other: "var(--muted)",
};

function resolveRange(sp: Search, today: string): { from: string; to: string; label: string; preset: string } {
  const thisMonth = today.slice(0, 7);
  if (sp.from && sp.to && DATE.test(sp.from) && DATE.test(sp.to) && sp.from <= sp.to) {
    return { from: sp.from, to: sp.to, label: `${formatDate(sp.from)} to ${formatDate(sp.to)}`, preset: "custom" };
  }
  if (sp.preset === "last-month") {
    const m = lastMonths(2)[0];
    return { ...monthRange(m), label: formatMonth(m), preset: "last-month" };
  }
  if (sp.preset === "this-year") {
    const y = today.slice(0, 4);
    return { from: `${y}-01-01`, to: `${y}-12-31`, label: `Year ${y}`, preset: "this-year" };
  }
  return { ...monthRange(thisMonth), label: formatMonth(thisMonth), preset: "this-month" };
}

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  await requireManager();
  const today = todayIST();
  const [clients, allPayments] = await Promise.all([listClients(), listPayments()]);
  const payments = allPayments.filter((p) => p.status === "valid");
  const range = resolveRange(sp, today);

  // 12-month overview (always the last 12 months)
  const months = lastMonths(12);
  const overview = months.map((m) => {
    const r = monthRange(m);
    const inMonth = payments.filter((p) => dateIST(p.paidAt) >= r.from && dateIST(p.paidAt) <= r.to);
    return {
      m,
      received: round2(inMonth.reduce((s, p) => s + p.amount, 0)),
      count: inMonth.length,
      expected: round2(clients.reduce((s, c) => s + expectedForMonth(c, m), 0)),
    };
  });

  // Selected range
  const inRange = payments
    .filter((p) => dateIST(p.paidAt) >= range.from && dateIST(p.paidAt) <= range.to)
    .sort((a, b) => a.paidAt.localeCompare(b.paidAt));
  const received = round2(inRange.reduce((s, p) => s + p.amount, 0));
  const rangeMonths: string[] = [];
  for (let m = range.from.slice(0, 7); m <= range.to.slice(0, 7) && rangeMonths.length < 36; ) {
    rangeMonths.push(m);
    const [y, mo] = m.split("-").map(Number);
    m = new Date(Date.UTC(y, mo, 1)).toISOString().slice(0, 7);
  }
  const expected = round2(rangeMonths.reduce((s, m) => s + clients.reduce((a, c) => a + expectedForMonth(c, m), 0), 0));
  const rate = expected > 0 ? Math.round((received / expected) * 100) : null;

  const byClient = new Map<string, { name: string; total: number; count: number }>();
  const byMethod = new Map<string, number>();
  for (const p of inRange) {
    const c = byClient.get(p.clientId) ?? { name: p.clientName, total: 0, count: 0 };
    c.total = round2(c.total + p.amount);
    c.count += 1;
    byClient.set(p.clientId, c);
    byMethod.set(p.method, round2((byMethod.get(p.method) ?? 0) + p.amount));
  }
  const slices = [...byMethod.entries()].map(([label, value]) => ({ label, value, color: METHOD_COLORS[label] ?? "var(--muted)" }));
  const chips = [["this-month", "This month"], ["last-month", "Last month"], ["this-year", "This year"]] as const;
  const exportHref = `/api/export/payments?from=${range.from}&to=${range.to}`;

  return (
    <>
      <PageHeader
        title="Revenue reports"
        subtitle={`Money received by payment date · ${range.label}`}
        actions={
          <>
            <PrintButton />
            <a href={exportHref} className="btn-primary"><Download className="size-4" aria-hidden /> Export CSV</a>
          </>
        }
      />

      <div className="mb-6 flex flex-wrap items-end gap-3 print:hidden">
        <nav aria-label="Period" className="flex gap-1 rounded-2xl border border-line-soft bg-ink-800/60 p-1 backdrop-blur">
          {chips.map(([value, label]) => (
            <Link key={value} href={`/reports?preset=${value}`} aria-current={range.preset === value ? "page" : undefined}
              className={`btn min-h-9 rounded-xl px-4 ${range.preset === value ? "bg-[image:var(--btn-grad)] text-white shadow-[0_6px_18px_-6px_rgb(76_99_255/0.9)]" : "text-muted hover:text-strong"}`}>{label}</Link>
          ))}
        </nav>
        <form className="flex flex-wrap items-end gap-2">
          <div><label htmlFor="from" className="label">From</label><input id="from" name="from" type="date" required defaultValue={range.from} className="input h-10 py-0" /></div>
          <div><label htmlFor="to" className="label">To</label><input id="to" name="to" type="date" required defaultValue={range.to} className="input h-10 py-0" /></div>
          <button type="submit" className={range.preset === "custom" ? "btn-primary" : "btn-ghost"}>Apply range</button>
        </form>
      </div>

      <section className="card relative mb-6 overflow-hidden p-6 sm:p-8" aria-label="Period summary">
        <div aria-hidden className="sheen" />
        <div aria-hidden className="float-slow pointer-events-none absolute -right-20 -top-24 size-80 rounded-full bg-accent-500/25 blur-[90px]" />
        <div aria-hidden className="float-slow pointer-events-none absolute -bottom-28 left-1/4 size-72 rounded-full bg-violet/20 blur-[90px]" style={{ animationDelay: "-5s" }} />
        <div className="relative grid gap-8 md:grid-cols-[auto_1fr] md:items-center">
          <div className="relative mx-auto size-40 shrink-0" role="img" aria-label={`Collection rate ${rate === null ? "not available" : rate + "%"}`}>
            <svg viewBox="0 0 120 120" className="size-full -rotate-90">
              <defs><linearGradient id="rate-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#22d3ee" /><stop offset="0.5" stopColor="#4c63ff" /><stop offset="1" stopColor="#a78bfa" /></linearGradient></defs>
              <circle cx="60" cy="60" r="50" fill="none" stroke="var(--ink-700)" strokeWidth="10" />
              <circle cx="60" cy="60" r="50" fill="none" stroke="url(#rate-g)" strokeWidth="10" strokeLinecap="round" pathLength="100"
                strokeDasharray={`${Math.min(100, rate ?? 0)} 100`} style={{ filter: "drop-shadow(0 0 8px rgb(76 99 255 / 0.8))", animation: "draw 1.2s cubic-bezier(0.22,1,0.36,1) both", ["--len" as string]: 100 }} />
            </svg>
            <div className="absolute inset-0 grid place-items-center text-center">
              <div>
                <p className="text-3xl font-extrabold tracking-tight text-strong"><CountText text={rate === null ? "-" : `${rate}%`} /></p>
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">Collected</p>
              </div>
            </div>
          </div>
          <div>
            <p className="eyebrow">Received · {range.label}</p>
            <p className="mt-2 text-5xl font-extrabold leading-none tracking-tight text-strong sm:text-6xl"><CountText text={formatINR(received)} /></p>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[
                { k: "Expected billing", v: formatINR(expected) },
                { k: "Payments", v: String(inRange.length) },
                { k: "Clients paid", v: String(byClient.size) },
              ].map((x) => (
                <div key={x.k} className="rounded-2xl border border-line-soft bg-ink-900/40 px-4 py-3 backdrop-blur">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">{x.k}</p>
                  <p className="mt-1 text-xl font-extrabold tracking-tight text-strong"><CountText text={x.v} /></p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="mb-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="card" aria-labelledby="ov">
          <h2 id="ov" className="mb-3 text-base font-bold tracking-tight text-strong">Expected vs received, last 12 months</h2>
          <GroupedBars title="Expected and received per month" data={overview.map((o) => ({ label: o.m.slice(5), expected: o.expected, received: o.received }))} />
        </section>
        <section className="card" aria-labelledby="mm">
          <h2 id="mm" className="mb-4 text-base font-bold tracking-tight text-strong">By payment method</h2>
          {slices.length === 0 ? <Empty title="No payments in this period" /> : <Donut title="Received by payment method" data={slices} />}
        </section>
      </div>

      <h2 className="mb-3 text-base font-bold tracking-tight text-strong">Month by month</h2>
      <ul className="space-y-3 md:hidden">
        {[...overview].reverse().map((r) => {
          const mr = monthRange(r.m);
          const pct = r.expected > 0 ? Math.min(100, Math.round((r.received / r.expected) * 100)) : 0;
          return (
            <li key={r.m} className="card p-4">
              <div className="flex items-center justify-between">
                <p className="font-bold text-strong">{formatMonth(r.m)}</p>
                <Link href={`/reports?from=${mr.from}&to=${mr.to}`} className="rounded-lg px-2 py-1 text-xs font-semibold text-accent-400 hover:bg-accent-500/15">Details</Link>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-sm">
                <div><p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">Expected</p><p className="font-semibold text-strong">{formatINR(r.expected)}</p></div>
                <div><p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">Received</p><p className="font-extrabold text-ok">{formatINR(r.received)}</p></div>
                <div><p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">Payments</p><p className="font-semibold text-strong">{r.count}</p></div>
              </div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-ink-700"><div className="h-full rounded-full bg-[image:var(--brand-grad)]" style={{ width: `${pct}%` }} /></div>
            </li>
          );
        })}
      </ul>
      <div className="hidden md:block">
      <TableWrap>
        <thead><tr>
          <th className="th">Month</th><th className="th">Expected</th><th className="th">Received</th>
          <th className="th">Payments</th><th className="th"></th>
        </tr></thead>
        <tbody className="divide-y divide-line-soft">
          {[...overview].reverse().map((r) => {
            const mr = monthRange(r.m);
            return (
              <tr key={r.m}>
                <td className="td font-medium text-strong">{formatMonth(r.m)}</td>
                <td className="td">{formatINR(r.expected)}</td>
                <td className="td"><span className="inline-flex items-center gap-3"><span className="w-24 font-bold text-ok">{formatINR(r.received)}</span>
                  <span className="hidden h-1.5 w-24 overflow-hidden rounded-full bg-ink-700 sm:block"><span className="block h-full rounded-full bg-[image:var(--brand-grad)]" style={{ width: `${r.expected > 0 ? Math.min(100, Math.round((r.received / r.expected) * 100)) : 0}%` }} /></span></span></td>
                <td className="td">{r.count}</td>
                <td className="td print:hidden"><Link href={`/reports?from=${mr.from}&to=${mr.to}`} className="rounded-lg px-2 py-1 text-xs font-semibold text-accent-400 transition hover:bg-accent-500/15">Details</Link></td>
              </tr>
            );
          })}
        </tbody>
      </TableWrap>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="min-w-0">
          <h2 className="mb-3 text-base font-bold tracking-tight text-strong">By client</h2>
          <div className="card">
            {byClient.size === 0 ? <Empty title="No payments in this period" /> : (
              <ul className="divide-y divide-line-soft">
                {[...byClient.entries()].sort((a, b) => b[1].total - a[1].total).map(([id, c], i, arr) => (
                  <li key={id} className="py-3 text-sm">
                    <div className="flex items-center justify-between gap-3">
                      <span className="flex min-w-0 items-center gap-3">
                        <span className={`grid size-7 shrink-0 place-items-center rounded-lg text-xs font-extrabold ${i === 0 ? "bg-[image:var(--btn-grad)] text-white" : "bg-ink-700 text-muted ring-1 ring-line"}`}>{i + 1}</span>
                        <Link href={`/clients/${id}`} className="truncate font-semibold text-strong hover:text-accent-400">{c.name}</Link>
                      </span>
                      <span className="shrink-0 text-xs text-muted">{c.count} payment(s) · <span className="text-sm font-extrabold text-ok">{formatINR(c.total)}</span></span>
                    </div>
                    <div className="mt-2 h-1 overflow-hidden rounded-full bg-ink-700"><div className="h-full rounded-full bg-[image:var(--brand-grad)]" style={{ width: `${Math.round((c.total / arr[0][1].total) * 100)}%` }} /></div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
        <section className="min-w-0">
          <h2 className="mb-3 text-base font-bold tracking-tight text-strong">All payments</h2>
          {inRange.length === 0 ? (
            <div className="card"><Empty title="No payments in this period" /></div>
          ) : (
            <TableWrap>
              <thead><tr><th className="th">Date & time</th><th className="th">Client</th><th className="th">Amount</th><th className="th">UPI</th></tr></thead>
              <tbody className="divide-y divide-line-soft">
                {inRange.map((p) => (
                  <tr key={p.id}>
                    <td className="td">{formatDateTime(p.paidAt)}</td>
                    <td className="td">{p.clientName}</td>
                    <td className="td font-semibold text-strong">{formatINR(p.amount)}</td>
                    <td className="td">{p.upiName ? `${p.upiName}${p.upiId ? ` · ${p.upiId}` : ""}` : p.method}</td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          )}
        </section>
      </div>
    </>
  );
}
