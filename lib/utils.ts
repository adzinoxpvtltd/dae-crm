const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function formatINR(n: number): string {
  // Whole rupees show without ".00"; paise only when present.
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(n);
}

/** Short form for tight spaces: ₹3.25 L, ₹1.2 Cr, ₹45K. */
export function formatINRCompact(n: number): string {
  const abs = Math.abs(n);
  const fmt = (v: number) => String(Math.round(v * 100) / 100);
  if (abs >= 1e7) return `₹${fmt(n / 1e7)} Cr`;
  if (abs >= 1e5) return `₹${fmt(n / 1e5)} L`;
  if (abs >= 1e3) return `₹${fmt(n / 1e3)}K`;
  return `₹${fmt(n)}`;
}

/** Today's date in India as YYYY-MM-DD. */
export function todayIST(now: number = Date.now()): string {
  return new Date(now + IST_OFFSET_MS).toISOString().slice(0, 10);
}

/** YYYY-MM of an ISO timestamp, in India time. */
export function monthIST(iso: string): string {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? "" : new Date(t + IST_OFFSET_MS).toISOString().slice(0, 7);
}

/** The last `n` calendar months (YYYY-MM) in India time, oldest first. */
export function lastMonths(n: number, now: number = Date.now()): string[] {
  const t = new Date(now + IST_OFFSET_MS);
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    out.push(new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - i, 1)).toISOString().slice(0, 7));
  }
  return out;
}

export function formatMonth(m: string): string {
  const [y, mo] = m.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(Date.UTC(y, mo - 1, 1)));
}

export function formatDateTime(iso: string): string {
  if (!iso) return "-";
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "-";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(t));
}

export function formatDate(d: string): string {
  if (!d) return "-";
  const t = Date.parse(d.length === 10 ? `${d}T00:00:00+05:30` : d);
  if (Number.isNaN(t)) return "-";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(t));
}

/** "2026-11-04T10:30" (datetime-local, India time) -> "2026-11-04T10:30:00+05:30" */
export function istInputToIso(input: string): string {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(input) ? `${input}:00+05:30` : "";
}

/** ISO timestamp -> "YYYY-MM-DDTHH:mm" in India time, for datetime-local inputs. */
export function isoToIstInput(iso: string): string {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? "" : new Date(t + IST_OFFSET_MS).toISOString().slice(0, 16);
}

/** Normalises an Indian mobile number to 10 digits, or returns null if invalid. */
export function normalizeMobile(raw: string): string | null {
  const digits = raw.replace(/[\s\-()]/g, "").replace(/^\+/, "");
  const m = /^(?:91|0)?([6-9]\d{9})$/.exec(digits);
  return m ? m[1] : null;
}

/** WhatsApp click-to-chat URL, or null when the number is not valid. */
export function whatsappUrl(mobile: string, message: string): string | null {
  const n = normalizeMobile(mobile);
  if (!n) return null;
  return `https://wa.me/91${n}?text=${encodeURIComponent(message)}`;
}

export function defaultReminderMessage(opts: {
  clientName: string;
  outstanding: number;
  dueDate: string;
  business: string;
  upiId?: string;
}): string {
  return [
    `Hello ${opts.clientName},`,
    `This is a friendly reminder from ${opts.business} regarding your pending payment of ${formatINR(opts.outstanding)}.`,
    `Your payment due date is ${formatDate(opts.dueDate)}.`,
    ...(opts.upiId ? [`You can pay by UPI to: ${opts.upiId}`] : []),
    "Please let us know once the payment is completed.",
    "Thank you,",
    opts.business,
  ].join("\n");
}

/** Guards against spreadsheet formula injection when exporting CSV. */
export function csvCell(v: string | number): string {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(headers: string[], rows: (string | number)[][]): string {
  return [headers, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
}

/** Whole days from `today` to `date` (YYYY-MM-DD). Negative when the date has passed. */
export function daysUntil(date: string, today: string = todayIST()): number {
  const a = Date.parse(`${date}T00:00:00Z`);
  const b = Date.parse(`${today}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.round((a - b) / 86400_000);
}

/** The first and last day (YYYY-MM-DD) of a YYYY-MM month. */
export function monthRange(month: string): { from: string; to: string } {
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, "0")}` };
}

/** Date part (YYYY-MM-DD) of an ISO timestamp in India time. */
export function dateIST(iso: string): string {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? "" : new Date(t + IST_OFFSET_MS).toISOString().slice(0, 10);
}

/**
 * Name shown on invoices and receipts for the person who recorded a payment.
 * The owner appears as the business team ("Digital Ads Expert Team"); staff and admins keep their own name.
 */
export function displayStaffName(user: { name: string; role: string } | undefined, businessName: string): string {
  if (!user) return "-";
  return user.role === "owner" ? `${businessName} Team` : user.name;
}

/** What this business sells. Shown when a client has no (or an old/invalid) service saved. */
export const DEFAULT_SERVICE = "Meta Ads Course";

/**
 * Display name of the course/plan for a client. The business sells a "Meta Ads Course" on a monthly plan,
 * so old rows that still say "Meta Ads Service(s)" (or only hold a stray number) are shown with the new name.
 */
export function serviceName(raw: string | undefined | null): string {
  const v = (raw ?? "").trim();
  if (!v || /^\d+$/.test(v) || /^meta\s*ads\s*services?$/i.test(v)) return DEFAULT_SERVICE;
  return v;
}
