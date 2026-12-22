import Link from "next/link";
import { Activity, ArrowDownRight, ArrowUpRight, Bell, IndianRupee, LogIn, Plus, StickyNote, UserRound } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { listAudit, listClients, listNotes, listPayments, listReminders, listUsers } from "@/lib/db";
import { expectedForMonth, groupPaymentsByClient, isLive, summarizeClient } from "@/lib/finance";
import { canViewClient, isManager } from "@/lib/permissions";
import {
  daysUntil, formatDate, formatDateTime, formatINR, formatMonth, lastMonths, monthIST, round2, todayIST,
} from "@/lib/utils";
import { Donut, GroupedBars } from "@/components/Charts";
import { DueBadge, Empty, PageHeader } from "@/components/ui";
import { CountText, Reveal } from "@/components/Motion";
import { Observations } from "@/components/Observations";
import { buildInsights, followUps as suggestFollowUps } from "@/lib/intel/insights";
import { actionLabel } from "../activity/labels";

export const metadata = { title: "Dashboard" };

const METHOD_COLORS: Record<string, string> = {
  UPI: "var(--accent-400)",
  "Bank Transfer": "var(--chart-3)",
  Cash: "var(--chart-4)",
  Other: "var(--chart-2)",
};

function greeting(): string {
  const hour = Number(new Intl.DateTimeFormat("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }).format(new Date())) % 24;
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

export default async function DashboardPage() {
  const user = await requireUser();
  const manager = isManager(user);
  const [allClients, allPayments, reminders, users, allNotes, log] = await Promise.all([
    listClients(), listPayments(), listReminders(), listUsers(), listNotes(), listAudit(),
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

  const validPayments = payments.filter((p) => p.status === "valid");
  const months = lastMonths(6);
  const monthly = months.map((m) => ({
    m,
    total: round2(validPayments.filter((p) => monthIST(p.paidAt) === m).reduce((s, p) => s + p.amount, 0)),
  }));
  // Same rule as the revenue reports: fees falling due in each month, set against payments dated in it.
  const comparison = monthly.map((x) => ({
    label: formatMonth(x.m).slice(0, 3),
    full: formatMonth(x.m),
    expected: round2(clients.reduce((s, c) => s + expectedForMonth(c, x.m), 0)),
    received: x.total,
  }));
  const hasComparison = comparison.some((x) => x.expected > 0 || x.received > 0);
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
  const recentPayments = [...payments].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
  // Managers see everything that happened; staff see their own actions (same rule as the Activity page).
  const activity = (manager ? log : log.filter((a) => a.userId === user.id)).slice(0, 6);
  // How old the unpaid money is, counted from each client's oldest unpaid due date.
  const ages = [
    { label: "1 to 30 days", min: 1, max: 30 },
    { label: "31 to 60 days", min: 31, max: 60 },
    { label: "Over 60 days", min: 61, max: Infinity },
  ].map((b) => ({ label: b.label, rows: overdue.filter((x) => { const d = -daysUntil(x.s.nextDue); return d >= b.min && d <= b.max; }) }))
    .map((b) => ({ label: b.label, count: b.rows.length, amount: round2(b.rows.reduce((a, x) => a + x.s.outstanding, 0)) }));
  const overdueAmount = round2(ages.reduce((a, b) => a + b.amount, 0));
  const dueSoon = sums
    .filter((x) => x.s.nextAmount > 0 && x.s.nextDue && x.s.nextDue <= in7)
    .sort((a, b) => a.s.nextDue.localeCompare(b.s.nextDue))
    .slice(0, 8);
  // Name and link a record only when this user may open it: every list here is already limited to visible clients.
  const paymentById = new Map(payments.map((p) => [p.id, p]));
  const reminderById = new Map(reminders.filter((r) => ids.has(r.clientId)).map((r) => [r.id, r]));
  const timeline = activity.map((a) => {
    const payment = a.entity === "payment" ? paymentById.get(a.entityId) : undefined;
    const reminder = a.entity === "reminder" ? reminderById.get(a.entityId) : undefined;
    const client = a.entity === "client" ? clientName.get(a.entityId) : undefined;
    const link = payment
      ? { href: `/payments/${payment.id}/receipt`, label: payment.clientName }
      : reminder
        ? { href: `/reminders/${reminder.id}`, label: reminder.clientName }
        : client
          ? { href: `/clients/${a.entityId}`, label: client }
          : null;
    const kind = a.action.split(".")[0];
    const Icon = kind === "payment" || kind === "invoice" ? IndianRupee
      : kind === "client" ? UserRound
        : kind === "reminder" ? Bell
          : kind === "note" || kind === "link" ? StickyNote
            : kind === "login" || kind === "logout" ? LogIn
              : Activity;
    return { a, link, Icon };
  });
  // Optional intelligence: only observations that the widgets above do not already show.
  const intel = { clients, payments, reminders: reminders.filter((r) => ids.has(r.clientId)), notes: allNotes.filter((n) => ids.has(n.clientId)) };
  const toFollow = suggestFollowUps(intel, today).filter((f) => !f.reminder || f.reminder.status !== "Sent").length;
  const lastRun = manager ? log.find((a) => a.action.startsWith("automation.") && a.action !== "automation.run_started") : undefined;
  const observations = [
    ...(manager ? buildInsights(intel, today).filter((i) => !["overdue-concentration", "collections-mtd"].includes(i.id)).map((i) => ({ id: i.id, title: i.title, href: "/intelligence#insights", important: i.tone === "warn" })) : []),
    ...(toFollow ? [{ id: "follow-ups", title: `${toFollow} follow-up(s) suggested`, href: "/intelligence#follow-ups", important: false }] : []),
    ...(lastRun ? [{ id: `run-${lastRun.id}`, title: `Latest automation activity: ${actionLabel(lastRun.action)}, ${formatDateTime(lastRun.at)}`, href: "/automations", important: false }] : []),
  ];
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

      <section aria-label="Financial overview" className="stat-strip lg:grid-cols-[1.5fr_1fr_1fr]">
        <div className="p-6 sm:p-8 lg:row-span-2">
          <p className="eyebrow">Received this month</p>
          <p className="mt-1 text-xs text-muted">{formatDate(`${today.slice(0, 7)}-01`)} to {formatDate(today)}</p>
          <p className="figure mt-4 text-5xl leading-none sm:text-6xl"><CountText text={formatINR(thisMonth)} /></p>
          <p className="mt-4 flex flex-wrap items-center gap-2 text-sm text-muted">
            {trend !== null && (
              <span className={`inline-flex items-center gap-0.5 font-bold ${trend >= 0 ? "text-ok" : "text-bad"}`}>
                {trend >= 0 ? <ArrowUpRight className="size-4" aria-hidden /> : <ArrowDownRight className="size-4" aria-hidden />}
                {Math.abs(trend)}%
              </span>
            )}
            <span>{trend === null ? "Nothing was received last month to compare with" : `against ${formatINR(lastMonth)} in all of last month`}</span>
          </p>
          <div className="mt-8">
            <div className="mb-2 flex justify-between text-xs text-muted">
              <span>All time, without archived: {formatINR(totalReceived)} received of {formatINR(totalBilling)} billed</span>
              <span className="font-bold text-accent-400">{collectedPct}%</span>
            </div>
            <div className="meter" role="img" aria-label={`${collectedPct}% of all billed money received`}><span style={{ width: `${collectedPct}%` }} /></div>
          </div>
        </div>
        {[
          { k: "Outstanding", v: formatINR(totalOutstanding), h: `Billed, not yet received · as of ${formatDate(today)}`, href: "/clients", tone: "" },
          { k: "Overdue", v: formatINR(overdueAmount), h: `${overdue.length} client${overdue.length === 1 ? "" : "s"} past the due date today`, href: "/clients?status=overdue", tone: overdue.length ? "!text-bad" : "" },
          { k: "Due today", v: String(dueToday.length), h: dueToday.length ? `${formatINR(round2(dueToday.reduce((a, x) => a + x.s.nextAmount, 0)))} expected` : "Nothing falls due today", href: "/clients", tone: "" },
          { k: "Clients", v: String(activeCount), h: `active today, of ${clients.length}${manager ? ` · ${users.filter((u) => u.status === "active").length} team members` : ""}`, href: "/clients", tone: "" },
        ].map((x) => (
          <Link key={x.k} href={x.href} className="group p-5 transition-colors hover:!bg-ink-850">
            <p className="text-xs font-semibold text-muted group-hover:text-accent-400">{x.k}</p>
            <p className={`figure mt-2 text-3xl leading-none ${x.tone}`}><CountText text={x.v} /></p>
            <p className="mt-2 text-xs text-muted">{x.h}</p>
          </Link>
        ))}
      </section>

      <div className="flex flex-col">
      <div className="mt-4 grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <section className="card min-w-0 p-6" aria-labelledby="rev">
          <div className="mb-4 flex items-baseline justify-between gap-3">
            <h2 id="rev" className="display text-lg">Expected vs received</h2>
            <span className="text-xs text-muted">{formatMonth(months[0])} to {formatMonth(months[months.length - 1])}</span>
          </div>
          <p className="mb-2 text-xs text-muted">Expected: fees falling due in the month. Received: payments dated in the month. The current month is still open.</p>
          {hasComparison
            ? <GroupedBars title="Expected and received per month, last 6 months" data={comparison} />
            : <Empty title="Nothing to chart yet" hint="Fees falling due and recorded payments appear here." />}
        </section>

        <section className="card p-6" aria-labelledby="age">
          <h2 id="age" className="display text-lg">Overdue by age</h2>
          <p className="text-xs text-muted">As of {formatDate(today)}</p>
          <p className="mb-5 mt-1 text-sm text-muted">{overdue.length ? `${formatINR(overdueAmount)} is past its due date` : "Nothing is overdue"}</p>
          <ul className="space-y-5">
            {ages.map((a) => (
              <li key={a.label}>
                <div className="mb-2 flex items-baseline justify-between gap-3 text-sm">
                  <span className="text-muted">{a.label} <span className="text-xs">({a.count})</span></span>
                  <span className="figure text-lg">{formatINR(a.amount)}</span>
                </div>
                <div className="meter"><span style={{ width: `${overdueAmount ? Math.round((a.amount / overdueAmount) * 100) : 0}%` }} /></div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="order-first mt-4 grid gap-4 xl:order-none xl:grid-cols-[1.6fr_1fr]">
        <Reveal className="h-full">
          <section className="card h-full p-6" aria-labelledby="up">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="up" className="display text-lg">Upcoming collections</h2>
              <Link href="/clients?status=overdue" className="text-xs font-semibold text-accent-400 hover:underline">All overdue</Link>
            </div>
            <p className="mb-3 text-xs text-muted">Overdue and due up to {formatDate(in7)}, oldest first</p>
            {dueSoon.length === 0 ? <Empty title="Nothing due soon" hint="Clients with a due date in the next 7 days appear here." /> : (
              <ul className="divide-y divide-line-soft">
                {dueSoon.map(({ c, s }) => (
                  <li key={c.id} className="flex items-center gap-3 py-3">
                    <span aria-hidden className={`h-9 w-0.5 shrink-0 rounded-full ${s.nextDue < today ? "bg-bad" : s.nextDue === today ? "bg-warn" : "bg-accent-400"}`} />
                    <div className="min-w-0 flex-1">
                      <Link href={`/clients/${c.id}`} className="block truncate text-sm font-semibold text-strong hover:text-accent-400">{c.name}</Link>
                      <DueBadge date={s.nextDue} />
                    </div>
                    <div className="text-right">
                      <p className="figure text-lg leading-tight">{formatINR(s.nextAmount)}</p>
                      <p className="text-xs text-muted">{formatDate(s.nextDue)}</p>
                    </div>
                    <Link href={`/clients/${c.id}#remind`} className="btn-ghost min-h-9 px-3 py-1 text-xs" aria-label={`Remind ${c.name}`}>Remind</Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </Reveal>

        <div className="grid content-start gap-4">
          {manager && (
            <section className="card p-6" aria-labelledby="pr">
              <h2 id="pr" className="display mb-2 text-lg">Waiting for approval <span className="text-sm text-muted">({pendingReminders.length})</span></h2>
              {pendingReminders.length === 0 ? <p className="text-sm text-muted">No reminders are waiting.</p> : (
                <ul className="divide-y divide-line-soft">
                  {pendingReminders.slice(0, 5).map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                      <span className="truncate font-semibold text-strong">{r.clientName}</span>
                      <Link href={`/reminders/${r.id}`} className="btn-ghost min-h-9 px-3 py-1 text-xs">Review</Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
          <section className="card p-6" aria-labelledby="fu">
            <h2 id="fu" className="display mb-2 text-lg">Follow-ups</h2>
            {followUps.length === 0 ? <p className="text-sm text-muted">No follow-ups in the next 7 days.</p> : (
              <ul className="divide-y divide-line-soft">
                {followUps.map((n) => (
                  <li key={n.id} className="py-2.5 text-sm">
                    <div className="flex justify-between gap-3">
                      <Link href={`/clients/${n.clientId}`} className="truncate font-semibold text-strong hover:text-accent-400">{clientName.get(n.clientId)}</Link>
                      <span className="shrink-0 text-xs text-muted">{formatDate(n.followUpOn)}</span>
                    </div>
                    <p className="truncate text-xs text-muted">{n.text}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Reveal className="h-full">
          <section className="card h-full p-6" aria-labelledby="act">
            <div className="mb-4 flex items-baseline justify-between gap-3">
              <h2 id="act" className="display text-lg">Recent activity</h2>
              <Link href="/activity" className="text-xs font-semibold text-accent-400 hover:underline">View all</Link>
            </div>
            {timeline.length === 0 ? <p className="text-sm text-muted">Nothing yet.</p> : (
              <ol className="space-y-4">
                {timeline.map(({ a, link, Icon }) => (
                  <li key={a.id} className="flex gap-3 text-sm">
                    <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full border border-line-soft text-muted"><Icon className="size-4" /></span>
                    <div className="min-w-0">
                      <p className="font-semibold text-strong">{actionLabel(a.action)}</p>
                      {link && <Link href={link.href} className="block truncate text-accent-400 hover:underline">{link.label}</Link>}
                      <p className="text-xs text-muted">{a.userName || "-"} · <time dateTime={a.at}>{formatDateTime(a.at)}</time></p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </Reveal>

        <Reveal className="h-full" delay={60}>
          <section className="card h-full p-6" aria-labelledby="rp">
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <h2 id="rp" className="display text-lg">Recent payments</h2>
              <Link href="/payments" className="text-xs font-semibold text-accent-400 hover:underline">View all</Link>
            </div>
            {recentPayments.length === 0 ? <Empty title="No payments yet" /> : (
              <ul className="divide-y divide-line-soft">
                {recentPayments.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-strong">{p.clientName}</p>
                      <p className="text-xs text-muted">{p.method} · {formatDate(p.paidAt.slice(0, 10))}{p.status === "void" ? " · voided" : ""}</p>
                    </div>
                    <span className={`figure text-lg ${p.status === "void" ? "!text-muted line-through" : "!text-ok"}`}>{formatINR(p.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </Reveal>

        <Reveal className="h-full" delay={120}>
          <section className="card h-full p-6" aria-labelledby="mth">
            <h2 id="mth" className="display text-lg">How clients pay</h2>
            <p className="mb-4 text-xs text-muted">Received in the last 6 months</p>
            {slices.length === 0 ? <Empty title="No payments yet" hint="Record a payment to see the split." /> : <Donut title="Received by payment method, last 6 months" data={slices} />}
            {topClients.length > 0 && (
              <>
                <h3 className="eyebrow mb-3 mt-6 border-t border-line-soft pt-5">Top clients · all time</h3>
                <ul className="space-y-2 text-sm">
                  {topClients.slice(0, 3).map(({ c, s: cs }) => (
                    <li key={c.id} className="flex justify-between gap-3">
                      <Link href={`/clients/${c.id}`} className="truncate text-body hover:text-accent-400">{c.name}</Link>
                      <span className="font-bold text-strong">{formatINR(cs.received)}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </Reveal>
      </div>
      <section className="card mt-5 p-6" aria-labelledby="obs">
        <div className="mb-2 flex items-center justify-between gap-3">
          <h2 id="obs" className="display text-lg">Observations</h2>
          <Link href="/intelligence" className="btn-ghost">Open intelligence</Link>
        </div>
        <Observations items={observations} day={today} />
      </section>
    </>
  );
}
