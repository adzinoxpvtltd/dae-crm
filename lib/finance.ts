import type { Client, PausePeriod, Payment, RateChange } from "./types";
import { dateIST, round2, todayIST } from "./utils";

export type PaymentState = "Paid" | "Partial" | "Unpaid" | "Overdue";

export interface ClientSummary {
  monthly: boolean;
  /** One-time: total amount. Monthly: billed so far (months due up to today, plus any month already part-paid). */
  total: number;
  received: number;
  outstanding: number;
  state: PaymentState;
  /** Next date a payment is due (YYYY-MM-DD), or "" when nothing more will fall due (paused or closed). */
  nextDue: string;
  /** Amount expected on nextDue: the outstanding balance, or the next month's amount if fully paid. */
  nextAmount: number;
  /** Largest payment that can be recorded now (monthly clients may prepay one month). */
  maxPayable: number;
}

const pad = (n: number) => String(n).padStart(2, "0");
const EPS = 0.004;
/** How many future months are looked at when finding the next due month. */
const LOOKAHEAD = 60;

/** Due date of billing cycle `n` (0 = first). Same day each month, clamped to month end (31st -> 30th/28th). */
export function cycleDate(firstDue: string, n: number): string {
  const [y, m, d] = firstDue.split("-").map(Number);
  const idx = y * 12 + (m - 1) + n;
  const yy = Math.floor(idx / 12);
  const mm = idx % 12;
  const daysInMonth = new Date(Date.UTC(yy, mm + 1, 0)).getUTCDate();
  return `${yy}-${pad(mm + 1)}-${pad(Math.min(d, daysInMonth))}`;
}

/** How many billing cycles have fallen due on or before `today` (ignores pauses; see summarizeClient). */
export function cyclesDue(firstDue: string, today: string): number {
  if (!firstDue || firstDue > today) return 0;
  let n = 0;
  while (n < 1200 && cycleDate(firstDue, n + 1) <= today) n++;
  return n + 1;
}

/** The monthly rate in force for a month due on `date`. */
export function rateFor(client: Pick<Client, "rateHistory" | "monthlyAmount">, date: string): number {
  const history = [...client.rateHistory].sort((a, b) => a.from.localeCompare(b.from));
  if (history.length === 0) return client.monthlyAmount;
  let rate = history[0].amount;
  for (const r of history) if (r.from <= date) rate = r.amount;
  return rate;
}

export function isPaused(pauses: PausePeriod[], date: string): boolean {
  return pauses.some((p) => p.from <= date && (!p.to || date < p.to));
}

/** The first billing day on or after `today`, on the same day of the month as `firstDue`. */
export function nextBillingDate(firstDue: string, today: string): string {
  if (!firstDue) return today;
  let n = 0;
  while (n < 1200 && cycleDate(firstDue, n) < today) n++;
  return cycleDate(firstDue, n);
}

/**
 * Pauses to store when a closed client is reopened: the time between closing and reopening becomes a pause,
 * so the months in between are never billed. A month due on the reopening day itself is billed.
 */
export function pausesAfterReopen(client: Pick<Client, "closedOn" | "pauses">, today: string): PausePeriod[] {
  if (!client.closedOn) return client.pauses;
  const from = new Date(Date.parse(`${client.closedOn}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  return from < today ? [...client.pauses, { from, to: today }] : client.pauses;
}

/** What a billing cycle costs: 0 for leads, paused months and months after a client was closed. */
export function cycleAmount(client: Client, n: number): number {
  const date = cycleDate(client.dueDate, n);
  if (client.status === "lead") return 0;
  if (client.status === "closed" && client.closedOn && date > client.closedOn) return 0;
  if (isPaused(client.pauses, date)) return 0;
  return rateFor(client, date);
}

/**
 * Payment records are the source of truth:
 * outstanding = billed - sum(valid payments), never below zero.
 * Payments are applied to the oldest unpaid month first.
 */
export function summarizeClient(client: Client, payments: Payment[], today = todayIST()): ClientSummary {
  const received = round2(
    payments
      .filter((p) => p.clientId === client.id && p.status === "valid")
      .reduce((sum, p) => sum + p.amount, 0),
  );

  if (client.billingType === "monthly" && client.dueDate) {
    const due = cyclesDue(client.dueDate, today);
    const count = due + LOOKAHEAD;
    const amounts: number[] = [];
    const prefix: number[] = [0]; // prefix[i] = total of the first i cycles
    for (let n = 0; n < count; n++) {
      const a = cycleAmount(client, n);
      amounts.push(a);
      prefix.push(round2(prefix[n] + a));
    }

    let billed = prefix[due];
    if (received > billed + EPS) {
      // A month that has been (even partly) paid counts as billed, even if its due date is still ahead.
      let p = due;
      while (p < count && prefix[p] < received - EPS) p++;
      billed = p < count ? prefix[p] : received;
    }
    const outstanding = Math.max(0, round2(billed - received));

    let nextIdx = -1;
    for (let n = 0; n < count; n++) {
      if (amounts[n] > 0 && prefix[n + 1] > received + EPS) { nextIdx = n; break; }
    }
    const nextDue = nextIdx >= 0 ? cycleDate(client.dueDate, nextIdx) : "";

    // One month ahead may be prepaid: up to the end of the first month that has not fallen due yet.
    let prepayIdx = -1;
    for (let n = due; n < count; n++) if (amounts[n] > 0) { prepayIdx = n; break; }
    const maxPayable = prepayIdx >= 0 ? Math.max(0, round2(prefix[prepayIdx + 1] - received)) : outstanding;

    let state: PaymentState;
    if (outstanding === 0 && billed > 0) state = "Paid";
    else if (outstanding > 0 && nextDue && nextDue < today) state = "Overdue";
    else if (received > 0 && outstanding > 0) state = "Partial";
    else state = "Unpaid";

    return {
      monthly: true, total: billed, received, outstanding, state, nextDue,
      nextAmount: outstanding > 0 ? outstanding : nextIdx >= 0 ? amounts[nextIdx] : 0,
      maxPayable,
    };
  }

  if (client.status === "lead") {
    return { monthly: false, total: 0, received, outstanding: 0, state: "Unpaid", nextDue: client.dueDate, nextAmount: 0, maxPayable: 0 };
  }

  const total = round2(client.totalAmount);
  const outstanding = Math.max(0, round2(total - received));
  let state: PaymentState;
  if (total > 0 && outstanding === 0) state = "Paid";
  else if (outstanding > 0 && client.dueDate && client.dueDate < today) state = "Overdue";
  else if (received > 0) state = "Partial";
  else state = "Unpaid";
  return {
    monthly: false, total, received, outstanding, state,
    nextDue: client.dueDate, nextAmount: outstanding, maxPayable: outstanding,
  };
}

/**
 * The balance as it stood right after `payment` was made. The receipt page and the invoice PDF both use this,
 * so they always show the same number, also when they are opened again months later.
 */
export function summaryAtPayment(client: Client, payments: Payment[], payment: Payment): ClientSummary {
  const upTo = payments.filter((p) =>
    p.id === payment.id || p.paidAt < payment.paidAt || (p.paidAt === payment.paidAt && p.createdAt < payment.createdAt));
  return summarizeClient(client, upTo, dateIST(payment.paidAt) || todayIST());
}

/** Billing expected for a calendar month (YYYY-MM): monthly cycles plus one-time totals falling due then. */
export function expectedForMonth(client: Client, month: string): number {
  if (client.status === "archived" || client.status === "lead" || !client.dueDate) return 0;
  const firstMonth = client.dueDate.slice(0, 7);
  if (client.billingType === "monthly") {
    if (month < firstMonth) return 0;
    const [fy, fm] = firstMonth.split("-").map(Number);
    const [my, mm] = month.split("-").map(Number);
    return cycleAmount(client, (my - fy) * 12 + (mm - fm));
  }
  return month === firstMonth ? client.totalAmount : 0;
}

/** Whether a client takes part in money totals (everything except archived clients). */
export const isLive = (c: Pick<Client, "status">) => c.status !== "archived";

export function parseRateHistory(raw: string): RateChange[] {
  try {
    const v = JSON.parse(raw || "[]");
    return Array.isArray(v)
      ? v.filter((r) => r && typeof r.from === "string" && Number.isFinite(Number(r.amount))).map((r) => ({ from: r.from, amount: Number(r.amount) }))
      : [];
  } catch {
    return [];
  }
}

export function parsePauses(raw: string): PausePeriod[] {
  try {
    const v = JSON.parse(raw || "[]");
    return Array.isArray(v)
      ? v.filter((p) => p && typeof p.from === "string").map((p) => ({ from: p.from, to: typeof p.to === "string" ? p.to : "" }))
      : [];
  } catch {
    return [];
  }
}

export function groupPaymentsByClient(payments: Payment[]): Map<string, Payment[]> {
  const map = new Map<string, Payment[]>();
  for (const p of payments) {
    const list = map.get(p.clientId);
    if (list) list.push(p);
    else map.set(p.clientId, [p]);
  }
  return map;
}
