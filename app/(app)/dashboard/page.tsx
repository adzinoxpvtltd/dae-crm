import Link from "next/link";
import {
  AlertTriangle, CalendarClock, Hourglass, IndianRupee, Plus, UserCheck, UserCog, Users, Wallet,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { listClients, listNotes, listPayments, listReminders, listUsers } from "@/lib/db";
import { groupPaymentsByClient, isLive, summarizeClient } from "@/lib/finance";
import { canViewClient, isManager } from "@/lib/permissions";
import {
  formatDate, formatDateTime, formatINR, lastMonths, monthIST, round2, todayIST,
} from "@/lib/utils";
import { AreaChart, Donut } from "@/components/Charts";
import { Badge, DueBadge, Empty, PageHeader, StatCard, Ticker } from "@/components/ui";
import { CountText, Reveal } from "@/components/Motion";

export const metadata = { title: "Dashboard" };

const METHOD_COLORS: Record<string, string> = {
  UPI: "var(--accent-400)",
  "Bank Transfer": "var(--ok)",
  Cash: "var(--info)",
  Other: "var(--muted)",
};

function greeting(): string {
  const hour = Number(new Intl.DateTimeFormat("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }).format(new Date())) % 24;
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

export default async function DashboardPage() {
  const user = await requireUser();
  const manager = isManager(user);
  const [allClients, allPayments, reminders, users, allNotes] = await Promise.all([
    listClients(), listPayments(), listReminders(), listUsers(), listNotes(),
  ]);

  const clients = allClients.filter((c) => canViewClient(user, c));
  const ids = new Set(clients.map((c) => c.id));
  const payments = allPayments.filter((p) => ids.has(p.clientId));
  const byClient = groupPaymentsByClient(payments);
  const today = todayIST();

  const live = clients.filter(isLive);
  const activeCount = clients.filter((c) => c.status === "active").length;
  const sums = live.map((c) => ({ c, s: summarizeClient(c, byClient.get(c.id) ?? [], today) }));
  const totalBilling = round2(sums.reduce((a, x) => a + x.s.total, 0));
  const totalReceived = round2(sums.reduce((a, x) => a + x.s.received, 0));
  const totalOutstanding = round2(sums.reduce((a, x) => a + x.s.outstanding, 0));
  const overdue = sums.filter((x) => x.s.state === "Overdue");
  const dueToday = sums.filter((x) => x.s.outstanding > 0 && x.s.nextDue === today);
  const in7 = new Date(Date.now() + 7 * 86400_000 + 5.5 * 3600_000).toISOString().slice(0, 10);
  const upcoming = sums
    .filter((x) => x.s.nextAmount > 0 && x.s.nextDue && x.s.nextDue <= in7)
    .sort((a, b) => a.s.nextDue.localeCompare(b.s.nextDue))
    .slice(0, 6);

  const validPayments = payments.filter((p) => p.status === "valid");
  const months = lastMonths(6);
  const monthly = months.map((m) => ({
    m,
    total: round2(validPayments.filter((p) => monthIST(p.paidAt) === m).reduce((s, p) => s + p.amount, 0)),
  }));
  const collectedPct = totalBilling > 0 ? Math.min(100, Math.round((totalReceived / totalBilling) * 100)) : 0;
  const thisMonth = monthly[monthly.length - 1].total;
  const lastMonth = monthly[monthly.length - 2].total;
  const trend = lastMonth > 0 ? Math.round(((thisMonth - lastMonth) / lastMonth) * 100) : null;

  const methodTotals = new Map<string, number>();
  for (const p of validPayments.filter((p) => months.includes(monthIST(p.paidAt)))) {
    methodTotals.set(p.method, round2((methodTotals.get(p.method) ?? 0) + p.amount));
  }
  const slices = [...methodTotals.entries()].map(([label, value]) => ({ label, value, color: METHOD_COLORS[label] ?? "var(--muted)" }));

  const clientName = new Map(clients.map((c) => [c.id, c.name]));
  const followUps = allNotes
    .filter((n) => n.kind === "note" && n.followUpOn && !n.done && ids.has(n.clientId) && n.followUpOn <= in7)
    .sort((a, b) => a.followUpOn.localeCompare(b.followUpOn))
    .slice(0, 6);
  const pendingReminders = reminders.filter((r) => r.status === "Pending" && ids.has(r.clientId));
  const topClients = sums.filter((x) => x.s.received > 0).sort((a, b) => b.s.received - a.s.received).slice(0, 5).map((x) => ({ c: x.c, s: x.s }));
  const recentClients = [...clients].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
  const recentPayments = [...payments].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
  const dateLabel = new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date());

  return (
    <>
      <PageHeader
        title={`${greeting()}, ${user.name.split(" ")[0]}`}
        subtitle={dateLabel}
        actions={
          <>
            <Link href="/payments/new" className="btn-primary"><Plus className="size-4" aria-hidden /> Add payment</Link>
            <Link href="/clients/new" className="btn-ghost"><Plus className="size-4" aria-hidden /> Add client</Link>
          </>
        }
      />

      <Ticker items={[
        ...recentPayments.slice(0, 5).map((p) => ({ tone: "ok" as const, text: `${p.clientName} paid ${formatINR(p.amount)} via ${p.method}` })),
        ...overdue.slice(0, 4).map((x) => ({ tone: "bad" as const, text: `${x.c.name} is overdue, ${formatINR(x.s.outstanding)} pending` })),
        ...dueToday.slice(0, 3).map((x) => ({ tone: "warn" as const, text: `${x.c.name} is due today, ${formatINR(x.s.nextAmount)}` })),
        ...upcoming.slice(0, 3).map((x) => ({ tone: "info" as const, text: `${x.c.name} due ${formatDate(x.s.nextDue)}, ${formatINR(x.s.nextAmount)}` })),
      ]} />

      <section className="card relative mb-6 overflow-hidden p-6 sm:p-8" aria-label="Collection overview">
        <div aria-hidden className="sheen" />
        <div aria-hidden className="float-slow pointer-events-none absolute -right-20 -top-24 size-80 rounded-full bg-accent-500/25 blur-[90px]" />
        <div aria-hidden className="float-slow pointer-events-none absolute -bottom-28 left-1/4 size-72 rounded-full bg-violet/20 blur-[90px]" style={{ animationDelay: "-5s" }} />
        <div className="relative grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:items-end">
          <div>
            <p className="eyebrow">Total received</p>
            <p className="mt-3 text-5xl font-extrabold leading-none tracking-tight text-strong sm:text-6xl"><CountText text={formatINR(totalReceived)} /></p>
            <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-muted">
              {trend !== null && (
                <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${trend >= 0 ? "bg-ok/12 text-ok" : "bg-bad/12 text-bad"}`}>
                  {trend >= 0 ? "▲" : "▼"} {Math.abs(trend)}% this month vs last
                </span>
              )}
              <span>of {formatINR(totalBilling)} billed</span>
            </div>
            <div className="mt-6">
              <div className="mb-2 flex justify-between text-xs font-semibold text-muted">
                <span>Collection progress</span>
                <span className="text-strong"><CountText text={`${collectedPct}%`} /></span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-ink-700/80 ring-1 ring-line-soft">
                <div className="h-full origin-left rounded-full bg-[image:var(--brand-grad)] shadow-[0_0_18px_rgb(76_99_255/0.8)]" style={{ width: `${collectedPct}%`, animation: "grow-x 1.1s cubic-bezier(0.22,1,0.36,1) both" }} />
              </div>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-1 lg:gap-4">
            {[
              { k: "Outstanding", v: formatINR(totalOutstanding), c: "text-strong", href: "" },
              { k: "Overdue", v: String(overdue.length), c: overdue.length ? "text-bad" : "text-strong", href: "/clients?status=overdue" },
              { k: "Due today", v: String(dueToday.length), c: "text-strong", href: "" },
            ].map((x, i) => (
              <div key={x.k} className={`${i === 0 ? "col-span-2 lg:col-span-1 " : ""}rounded-2xl border border-line-soft bg-ink-900/40 px-4 py-3 backdrop-blur`}>
                <dt className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">{x.k}</dt>
                <dd className={`mt-1 text-xl font-extrabold tracking-tight ${x.c}`}>{x.href ? <Link href={x.href} className="inline-flex items-center gap-1 underline decoration-dotted underline-offset-4 hover:text-accent-400"><CountText text={x.v} /></Link> : <CountText text={x.v} />}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <div className="stagger grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total clients" value={String(clients.length)} icon={Users} />
        <StatCard label="Active clients" value={String(activeCount)} icon={UserCheck} />
        <StatCard label="Total billing" value={formatINR(totalBilling)} tone="accent" icon={Wallet} />
        {manager && <StatCard label="Team members" value={String(users.filter((u) => u.status === "active").length)} icon={UserCog} />}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Reveal className="h-full" delay={0}><section className="card h-full" aria-labelledby="rev">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 id="rev" className="text-base font-bold tracking-tight text-strong">Monthly collection</h2>
            <span className="text-xs text-muted">Last 6 months</span>
          </div>
          <AreaChart title="Payments received per month" data={monthly.map((x) => ({ label: x.m.slice(5) + "/" + x.m.slice(2, 4), value: x.total }))} />
        </section></Reveal>

        <Reveal className="h-full" delay={90}><section className="card h-full" aria-labelledby="mth">
          <h2 id="mth" className="mb-4 text-base font-bold tracking-tight text-strong">Payment methods</h2>
          {slices.length === 0 ? <Empty title="No payments yet" hint="Record a payment to see the split." /> : <Donut title="Received by payment method" data={slices} />}
        </section></Reveal>

        <Reveal className="h-full" delay={0}><section className="card h-full" aria-labelledby="tc">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 id="tc" className="text-base font-bold tracking-tight text-strong">Top clients by revenue</h2>
            <span className="text-xs text-muted">All time received</span>
          </div>
          {topClients.length === 0 ? <Empty title="No payments yet" hint="Clients who pay the most appear here." /> : (
            <ul className="space-y-4">
              {topClients.map(({ c, s: cs }, i) => (
                <li key={c.id}>
                  <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span className={`grid size-6 shrink-0 place-items-center rounded-md text-[11px] font-extrabold ${i === 0 ? "bg-[image:var(--btn-grad)] text-white" : "bg-ink-700 text-muted ring-1 ring-line"}`}>{i + 1}</span>
                      <Link href={`/clients/${c.id}`} className="truncate font-semibold text-strong hover:text-accent-400">{c.name}</Link>
                    </span>
                    <span className="shrink-0 font-extrabold tracking-tight text-ok">{formatINR(cs.received)}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-ink-700">
                    <div className="h-full origin-left rounded-full bg-[image:var(--brand-grad)]" style={{ width: `${Math.round((cs.received / topClients[0].s.received) * 100)}%`, animation: `grow-x 1s cubic-bezier(0.22,1,0.36,1) ${i * 90}ms both` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section></Reveal>

        <Reveal className="h-full" delay={90}><section className="card h-full" aria-labelledby="up">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 id="up" className="text-base font-bold tracking-tight text-strong">Upcoming and overdue dues</h2>
            <span className="text-xs text-muted">Next 7 days</span>
          </div>
          {upcoming.length === 0 ? <Empty title="Nothing due soon" hint="Clients with a due date in the next 7 days appear here." /> : (
            <ul className="divide-y divide-line-soft">
              {upcoming.map(({ c, s }) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <div>
                    <Link href={`/clients/${c.id}`} className="font-medium text-strong hover:text-accent-400">{c.name}</Link>
                    <DueBadge date={s.nextDue} />
                  </div>
                  <span className="flex items-center gap-3">
                    <span className="text-right"><span className="font-semibold text-strong">{formatINR(s.nextAmount)}</span><span className="block text-xs text-muted">{formatDate(s.nextDue)}</span></span>
                    <Link href={`/clients/${c.id}#remind`} className="btn-ghost min-h-9 px-3 py-1 text-xs">Remind</Link>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section></Reveal>

        <Reveal className="h-full" delay={0}><section className="card h-full" aria-labelledby="rp">
          <h2 id="rp" className="mb-3 text-base font-bold tracking-tight text-strong">Recent payments</h2>
          {recentPayments.length === 0 ? <Empty title="No payments yet" /> : (
            <ul className="divide-y divide-line-soft">
              {recentPayments.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <div>
                    <span className="font-medium text-strong">{p.clientName}</span> <Badge value={p.status} />
                    <span className="block text-xs text-muted">{p.method} · {formatDateTime(p.paidAt)}</span>
                  </div>
                  <span className="font-semibold text-ok">{formatINR(p.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </section></Reveal>

        <Reveal className="h-full" delay={90}><section className="card h-full" aria-labelledby="rc">
          <h2 id="rc" className="mb-3 text-base font-bold tracking-tight text-strong">Recent clients</h2>
          {recentClients.length === 0 ? <Empty title="No clients yet" action={<Link href="/clients/new" className="btn-primary">Add your first client</Link>} /> : (
            <ul className="divide-y divide-line-soft">
              {recentClients.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-500/15 text-xs font-extrabold text-accent-400 ring-1 ring-accent-500/25">{c.name.slice(0, 1).toUpperCase()}</span>
                    <Link href={`/clients/${c.id}`} className="truncate font-semibold text-strong hover:text-accent-400">{c.name}</Link>
                  </span>
                  <span className="text-xs text-muted">{formatDateTime(c.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </section></Reveal>

        <Reveal className="h-full" delay={0}><section className="card h-full" aria-labelledby="fu">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 id="fu" className="text-base font-bold tracking-tight text-strong">Follow-ups</h2>
            <span className="text-xs text-muted">Due in 7 days or overdue</span>
          </div>
          {followUps.length === 0 ? <Empty title="No follow-ups due" hint="Add a follow-up date when you save a note on a client." /> : (
            <ul className="divide-y divide-line-soft">
              {followUps.map((n) => (
                <li key={n.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <div className="min-w-0">
                    <Link href={`/clients/${n.clientId}`} className="font-medium text-strong hover:text-accent-400">{clientName.get(n.clientId)}</Link>
                    <p className="truncate text-xs text-muted">{n.text}</p>
                  </div>
                  <span className="shrink-0 text-right text-xs text-muted">{formatDate(n.followUpOn)}<DueBadge date={n.followUpOn} /></span>
                </li>
              ))}
            </ul>
          )}
        </section></Reveal>

        {manager && (
          <Reveal className="h-full" delay={90}><section className="card h-full" aria-labelledby="pr">
            <h2 id="pr" className="mb-3 text-base font-bold tracking-tight text-strong">Pending approvals ({pendingReminders.length})</h2>
            {pendingReminders.length === 0 ? <Empty title="No reminders waiting" /> : (
              <ul className="divide-y divide-line-soft">
                {pendingReminders.slice(0, 6).map((r) => (
                  <li key={r.id} className="flex items-center justify-between py-2.5 text-sm">
                    <span className="font-medium text-strong">{r.clientName}</span>
                    <Link href={`/reminders/${r.id}`} className="btn-primary min-h-8 px-3 py-1">Review</Link>
                  </li>
                ))}
              </ul>
            )}
          </section></Reveal>
        )}
      </div>
    </>
  );
}
