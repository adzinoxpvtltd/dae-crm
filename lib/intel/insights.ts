/**
 * Deterministic business intelligence. Pure functions over CRM records: no AI, no network, no writes.
 * Money always comes from lib/finance, so these figures can never disagree with the rest of the CRM.
 * An insight is returned only when there is enough data to support it.
 */
import { expectedForMonth, groupPaymentsByClient, isLive, summarizeClient, type ClientSummary } from "../finance";
import type { Client, Note, Payment, Reminder } from "../types";
import { dateIST, daysUntil, formatDate, formatINR, formatMonth, lastMonths, monthIST, round2, todayIST } from "../utils";

export interface Insight {
  id: string;
  area: "business" | "finance" | "clients" | "operations";
  tone: "info" | "good" | "warn";
  title: string;
  explanation: string;
  period: string;
  data: { label: string; value: string; href?: string }[];
  method: string;
  limitations: string;
  action: { label: string; href: string };
}

export interface IntelData {
  clients: Client[];
  payments: Payment[];
  reminders: Reminder[];
  notes: Note[];
}

const sum = (list: number[]) => round2(list.reduce((a, b) => a + b, 0));
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const shiftDay = (day: string, by: number) => new Date(Date.parse(`${day}T00:00:00Z`) + by * 86400_000).toISOString().slice(0, 10);

export function summaries(data: Pick<IntelData, "clients" | "payments">, today = todayIST()) {
  const byClient = groupPaymentsByClient(data.payments);
  return data.clients.filter(isLive).map((c) => ({ c, s: summarizeClient(c, byClient.get(c.id) ?? [], today) }));
}

/**
 * Money actually received: every valid payment, archived clients included, as in the dashboard chart
 * and the revenue reports. (Balances still leave archived clients out.)
 */
export function receivedPayments(data: Pick<IntelData, "clients" | "payments">): Payment[] {
  const ids = new Set(data.clients.map((c) => c.id));
  return data.payments.filter((p) => p.status === "valid" && ids.has(p.clientId));
}

export function monthlyCollections(data: Pick<IntelData, "clients" | "payments">, months = 6, now = Date.now()) {
  const valid = receivedPayments(data);
  return lastMonths(months, now).map((month) => {
    const rows = valid.filter((p) => monthIST(p.paidAt) === month);
    return {
      month,
      received: sum(rows.map((p) => p.amount)),
      payments: rows.length,
      expected: sum(data.clients.map((c) => expectedForMonth(c, month))),
    };
  });
}

/** How collections this month so far compare with the same days of last month. Null without a fair base. */
export function monthToDate(data: Pick<IntelData, "clients" | "payments">, today = todayIST()) {
  const [prev, current] = lastMonths(2, Date.parse(`${today}T12:00:00+05:30`));
  const day = Number(today.slice(8, 10));
  const upTo = (month: string) =>
    receivedPayments(data).filter((p) => monthIST(p.paidAt) === month && Number(dateIST(p.paidAt).slice(8, 10)) <= day);
  const now = upTo(current);
  const before = upTo(prev);
  if (before.length === 0) return null;
  const a = sum(now.map((p) => p.amount));
  const b = sum(before.map((p) => p.amount));
  if (b <= 0) return null;
  return { current, prev, day, now: a, before: b, nowCount: now.length, beforeCount: before.length, pct: Math.round(((a - b) / b) * 100) };
}

export function overdueList(data: Pick<IntelData, "clients" | "payments">, today = todayIST()) {
  return summaries(data, today)
    .filter((x) => x.s.state === "Overdue" && x.s.outstanding > 0)
    .map((x) => ({ ...x, days: Math.max(0, -daysUntil(x.s.nextDue, today)) }))
    .sort((a, b) => b.s.outstanding - a.s.outstanding);
}

/**
 * Reminders that were marked sent at least `windowDays` ago, and how many were followed by a payment
 * inside that window. This is a sequence, not proof that the reminder caused the payment.
 */
export function reminderFollowThrough(data: Pick<IntelData, "reminders" | "payments">, today = todayIST(), windowDays = 7) {
  const sent = data.reminders.filter((r) => r.status === "Sent" && r.sentAt && dateIST(r.sentAt) <= shiftDay(today, -windowDays));
  const followed = sent.filter((r) => {
    const from = dateIST(r.sentAt);
    const to = shiftDay(from, windowDays);
    return data.payments.some((p) => p.status === "valid" && p.clientId === r.clientId && Date.parse(p.paidAt) >= Date.parse(r.sentAt) && dateIST(p.paidAt) <= to);
  });
  return { sent: sent.length, followed: followed.length, windowDays };
}

export function buildInsights(data: IntelData, today = todayIST()): Insight[] {
  const out: Insight[] = [];
  const all = summaries(data, today);
  const now = Date.parse(`${today}T12:00:00+05:30`);

  const mtd = monthToDate(data, today);
  if (mtd && mtd.beforeCount >= 3) {
    const direction = mtd.pct > 0 ? "higher" : mtd.pct < 0 ? "lower" : "level";
    out.push({
      id: "collections-mtd",
      area: "finance",
      tone: mtd.pct < -15 ? "warn" : mtd.pct > 0 ? "good" : "info",
      title: direction === "level" ? "Collections are level with last month" : `Collections are ${Math.abs(mtd.pct)}% ${direction} than at this point last month`,
      explanation: `${formatINR(mtd.now)} received in the first ${mtd.day} days of ${formatMonth(mtd.current)}, against ${formatINR(mtd.before)} in the same days of ${formatMonth(mtd.prev)}.`,
      period: `Days 1 to ${mtd.day} of ${formatMonth(mtd.prev)} and ${formatMonth(mtd.current)}`,
      data: [
        { label: formatMonth(mtd.current), value: `${formatINR(mtd.now)} from ${count(mtd.nowCount, "payment")}` },
        { label: formatMonth(mtd.prev), value: `${formatINR(mtd.before)} from ${count(mtd.beforeCount, "payment")}` },
      ],
      method: "Sum of valid payments by payment date (IST), same day range in both months. Voided payments are left out.",
      limitations: "A few large payments can move this a lot, and billing dates may fall differently in the two months.",
      action: { label: "Open payments", href: "/payments" },
    });
  }

  const overdue = overdueList(data, today);
  if (overdue.length > 0) {
    const total = sum(overdue.map((x) => x.s.outstanding));
    const top = overdue.slice(0, 3);
    const topShare = total > 0 ? Math.round((sum(top.map((x) => x.s.outstanding)) / total) * 100) : 0;
    out.push({
      id: "overdue-concentration",
      area: "finance",
      tone: "warn",
      title: `${formatINR(total)} is overdue across ${count(overdue.length, "client")}`,
      explanation: overdue.length > 3 ? `The three largest balances make up ${topShare}% of the overdue amount.` : "Every overdue balance is listed below.",
      period: `As of ${formatDate(today)}`,
      data: top.map((x) => ({ label: x.c.name, value: `${formatINR(x.s.outstanding)}, ${count(x.days, "day")} overdue`, href: `/clients/${encodeURIComponent(x.c.id)}` })),
      method: "Outstanding balance of every client whose payment state is Overdue, from the same calculation used on the client page.",
      limitations: "Based on recorded payments only. A payment received but not yet entered still shows as due.",
      action: { label: "Review follow-ups", href: "/intelligence#follow-ups" },
    });
  }

  const months = monthlyCollections(data, 4, now).slice(0, 3); // three complete months
  if (months.every((m) => m.expected > 0 && m.payments > 0)) {
    const expected = sum(months.map((m) => m.expected));
    const received = sum(months.map((m) => m.received));
    const pct = Math.round((received / expected) * 100);
    out.push({
      id: "collection-rate",
      area: "business",
      tone: pct < 80 ? "warn" : "good",
      title: `Payments received equal ${pct}% of fees billed over the last three months`,
      explanation: `${formatINR(received)} received against ${formatINR(expected)} falling due.`,
      period: `${formatMonth(months[0].month)} to ${formatMonth(months[2].month)}`,
      data: months.map((m) => ({ label: formatMonth(m.month), value: `${formatINR(m.received)} of ${formatINR(m.expected)}` })),
      method: "Fees falling due in each month compared with payments dated in that month, as in the revenue reports.",
      limitations: "Late and advance payments count in the month they were received, so a single month can be above or below 100%.",
      action: { label: "Open reports", href: "/reports" },
    });
  }

  const added = (from: string, to: string) => data.clients.filter((c) => isLive(c) && c.createdAt && dateIST(c.createdAt) > from && dateIST(c.createdAt) <= to);
  const recent = added(shiftDay(today, -30), today);
  const earlier = added(shiftDay(today, -60), shiftDay(today, -30));
  // A comparison needs records that go back further than the window being compared.
  const oldest = data.clients.map((c) => dateIST(c.createdAt)).filter(Boolean).sort()[0];
  if (oldest && oldest <= shiftDay(today, -60) && recent.length + earlier.length > 0) {
    out.push({
      id: "new-clients",
      area: "clients",
      tone: recent.length >= earlier.length ? "good" : "info",
      title: `${count(recent.length, "new client")} in the last 30 days`,
      explanation: `The 30 days before that had ${earlier.length}.`,
      period: `${formatDate(shiftDay(today, -59))} to ${formatDate(today)}`,
      data: [
        { label: "Last 30 days", value: String(recent.length) },
        { label: "Previous 30 days", value: String(earlier.length) },
      ],
      method: "Count of client records by the date they were added to the CRM, archived clients left out.",
      limitations: "The date a record was added can differ from the date the client joined, for example after a bulk import.",
      action: { label: "Open clients", href: "/clients" },
    });
  }

  const eligible = data.clients.filter((c) => c.status === "active" || c.status === "paused" || c.status === "closed");
  if (eligible.length >= 5) {
    const active = eligible.filter((c) => c.status === "active").length;
    const pct = Math.round((active / eligible.length) * 100);
    out.push({
      id: "active-share",
      area: "clients",
      tone: "info",
      title: `${pct}% of billed clients are active today`,
      explanation: `${active} of ${eligible.length} clients are active. The rest are paused or closed.`,
      period: `As of ${formatDate(today)}`,
      data: ["active", "paused", "closed"].map((st) => ({ label: st, value: String(eligible.filter((c) => c.status === st).length) })),
      method: "Current client status. Leads and archived clients are not counted.",
      limitations: "This is a snapshot, not a retention rate over time: the CRM does not store a history of status changes.",
      action: { label: "Open clients", href: "/clients" },
    });
  }

  const ft = reminderFollowThrough(data, today);
  if (ft.sent >= 5) {
    out.push({
      id: "reminder-follow-through",
      area: "operations",
      tone: "info",
      title: `${ft.followed} of ${ft.sent} sent reminders were followed by a payment within ${ft.windowDays} days`,
      explanation: "This shows what happened after reminders, not that the reminder was the reason.",
      period: `Reminders marked sent up to ${formatDate(shiftDay(today, -ft.windowDays))}`,
      data: [{ label: "Followed by a payment", value: `${Math.round((ft.followed / ft.sent) * 100)}%` }],
      method: `A valid payment by the same client dated within ${ft.windowDays} days of the date the reminder was marked sent.`,
      limitations: "Relies on staff marking reminders as sent. Clients may have paid without the reminder.",
      action: { label: "Open reminders", href: "/reminders" },
    });
  }

  const stale = data.reminders.filter((r) => r.status === "Pending" && r.createdAt && dateIST(r.createdAt) <= shiftDay(today, -2));
  if (stale.length > 0) {
    out.push({
      id: "approval-backlog",
      area: "operations",
      tone: "warn",
      title: `${count(stale.length, "reminder has", "reminders have")} waited more than a day for approval`,
      explanation: "Reminders cannot be sent until a manager approves them.",
      period: `As of ${formatDate(today)}`,
      data: stale.slice(0, 3).map((r) => ({ label: r.clientName, value: `requested ${formatDate(dateIST(r.createdAt))}`, href: `/reminders/${encodeURIComponent(r.id)}` })),
      method: "Reminders in Pending state requested two or more days ago.",
      limitations: "Counts calendar days, including holidays.",
      action: { label: "Review approvals", href: "/reminders" },
    });
  }

  return out;
}

// ---------- Follow-up suggestions ----------

/** After this many days a sent reminder no longer counts as the follow-up for an unpaid amount. */
export const SENT_REMINDER_DAYS = 7;

export interface FollowUp {
  key: string;
  clientId: string;
  name: string;
  kind: "overdue" | "due-soon" | "note";
  outstanding: number;
  amount: number;
  dueDate: string;
  reason: string;
  timing: string;
  /** State of the latest unsent or recently sent reminder for this due date, if any. */
  reminder: { id: string; status: Reminder["status"]; stale: boolean } | null;
}

export function followUps(data: IntelData, today = todayIST()): FollowUp[] {
  const out: FollowUp[] = [];
  const soon = shiftDay(today, 7);
  const rows = summaries(data, today);
  const latestReminder = (clientId: string, dueDate: string) => {
    const match = data.reminders
      .filter((r) => r.clientId === clientId && r.dueDate === dueDate && r.status !== "Rejected" && r.status !== "Cancelled")
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    if (!match) return null;
    const stale = match.status === "Sent" && !!match.sentAt && dateIST(match.sentAt) <= shiftDay(today, -SENT_REMINDER_DAYS);
    return { id: match.id, status: match.status, stale };
  };
  for (const { c, s } of rows) {
    if (c.status === "lead" || s.nextAmount <= 0 || !s.nextDue) continue;
    const late = s.state === "Overdue" && s.outstanding > 0;
    if (!late && s.nextDue > soon) continue;
    const days = daysUntil(s.nextDue, today);
    const reminder = latestReminder(c.id, s.nextDue);
    out.push({
      key: `${c.id}:${s.nextDue}`,
      clientId: c.id,
      name: c.name,
      kind: late ? "overdue" : "due-soon",
      outstanding: s.outstanding,
      amount: late ? s.outstanding : s.nextAmount,
      dueDate: s.nextDue,
      reason: late
        ? `${formatINR(s.outstanding)} overdue since ${formatDate(s.nextDue)}`
        : `${formatINR(s.nextAmount)} ${days <= 0 ? "due today" : `due on ${formatDate(s.nextDue)}`}`,
      timing: reminder?.status === "Pending" ? "Waiting for approval"
        : reminder?.status === "Approved" ? "Approved, ready to send"
          : reminder?.stale ? "Sent over a week ago, still unpaid: follow up again"
          : reminder?.status === "Sent" ? "Reminder sent recently"
            : late || days <= 0 ? "Follow up today" : days <= 3 ? "Send a reminder now" : "Remind closer to the due date",
      reminder,
    });
  }
  const names = new Map(rows.map((x) => [x.c.id, x.c.name]));
  for (const n of data.notes) {
    if (n.kind !== "note" || n.done || !n.followUpOn || n.followUpOn > today || !names.has(n.clientId)) continue;
    out.push({
      key: `note:${n.id}`, clientId: n.clientId, name: names.get(n.clientId)!, kind: "note", outstanding: 0, amount: 0, dueDate: n.followUpOn,
      reason: `Follow-up note set for ${formatDate(n.followUpOn)}`, timing: "Follow up today", reminder: null,
    });
  }
  const rank = { overdue: 0, "due-soon": 1, note: 2 };
  return out.sort((a, b) => rank[a.kind] - rank[b.kind] || b.amount - a.amount);
}

// ---------- One client ----------

export function clientIntelligence(client: Client, data: IntelData, today = todayIST()) {
  const payments = data.payments.filter((p) => p.clientId === client.id);
  const summary: ClientSummary = summarizeClient(client, payments, today);
  const valid = payments.filter((p) => p.status === "valid").sort((a, b) => b.paidAt.localeCompare(a.paidAt));
  const reminders = data.reminders.filter((r) => r.clientId === client.id);
  const risks: { label: string; evidence: string }[] = [];
  if (summary.state === "Overdue" && summary.outstanding > 0) {
    const days = -daysUntil(summary.nextDue, today);
    if (days >= 30) risks.push({ label: "Payment long overdue", evidence: `${formatINR(summary.outstanding)} unpaid for ${days} days, since ${formatDate(summary.nextDue)}.` });
  }
  const sentUnpaid = reminders.filter((r) => r.status === "Sent" && r.dueDate === summary.nextDue);
  if (summary.state === "Overdue" && sentUnpaid.length >= 2) {
    risks.push({ label: "Repeated reminders, not fully paid", evidence: `${sentUnpaid.length} reminders marked sent for the ${formatDate(summary.nextDue)} due date and it is still not fully paid.` });
  }
  const timeline = [
    ...payments.map((p) => ({ at: p.paidAt, text: `${p.status === "void" ? "Voided payment" : "Payment"} of ${formatINR(p.amount)} (${p.method})`, href: `/payments/${encodeURIComponent(p.id)}/receipt` })),
    ...reminders.map((r) => ({ at: r.sentAt || r.createdAt, text: `Reminder ${r.status.toLowerCase()} for ${formatDate(r.dueDate)}`, href: `/reminders/${encodeURIComponent(r.id)}` })),
    ...data.notes.filter((n) => n.clientId === client.id && n.kind === "note").map((n) => ({ at: n.createdAt, text: "Note added", href: `/clients/${encodeURIComponent(client.id)}` })),
    ...(client.createdAt ? [{ at: client.createdAt, text: "Client added", href: `/clients/${encodeURIComponent(client.id)}` }] : []),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 12);
  return { summary, payments: valid, lastPayment: valid[0] ?? null, risks, timeline };
}

// ---------- Things worth a second look ----------

export interface Anomaly { id: string; title: string; detail: string; href: string }

/** Simple record checks. Each one asks a person to look; none of them says something is wrong. */
export function anomalies(data: Pick<IntelData, "clients" | "payments">, today = todayIST()): Anomaly[] {
  const out: Anomaly[] = [];
  const since = shiftDay(today, -30);
  const seen = new Map<string, Payment>();
  for (const p of receivedPayments(data).filter((p) => dateIST(p.paidAt) >= since).sort((a, b) => a.paidAt.localeCompare(b.paidAt))) {
    const key = `${p.clientId}|${p.amount}|${dateIST(p.paidAt)}`;
    if (seen.has(key)) {
      out.push({ id: `dup:${p.id}`, title: `Two payments of ${formatINR(p.amount)} on the same day`, detail: `${p.clientName}, ${formatDate(dateIST(p.paidAt))}. Check that it was not entered twice.`, href: `/clients/${encodeURIComponent(p.clientId)}` });
    } else seen.set(key, p);
  }
  const voided = data.payments.filter((p) => p.status === "void" && dateIST(p.paidAt) >= since);
  if (voided.length > 0) {
    out.push({ id: "voided", title: `${count(voided.length, "voided payment")} dated in the last 30 days`, detail: `Total ${formatINR(sum(voided.map((p) => p.amount)))}. Open payments to see the reasons.`, href: "/payments" });
  }
  return out;
}
