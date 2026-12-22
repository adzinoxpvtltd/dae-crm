import type { Payment } from "./types";
import { dateIST } from "./utils";

type Numbered = Pick<Payment, "id" | "paidAt"> & { createdAt?: string; invoiceNo?: string };

/**
 * Invoice number such as INV-2026-0007.
 * New payments get their number stored (Payment.invoiceNo) when they are recorded, so it never changes
 * afterwards: not when another client is deleted, not when a paid date is edited.
 * Old rows without a stored number fall back to the order they were entered in, per calendar year;
 * run `npm run setup:sheets` once to store those numbers too.
 */
export function invoiceNumber(payment: Numbered, all: Numbered[], prefix = "INV"): string {
  if (payment.invoiceNo) return payment.invoiceNo;
  return derivedNumber(payment, all, prefix);
}

function derivedNumber(payment: Numbered, all: Numbered[], prefix: string): string {
  const year = dateIST(payment.paidAt).slice(0, 4);
  const sameYear = all
    .filter((p) => dateIST(p.paidAt).slice(0, 4) === year)
    .sort((a, b) => (a.createdAt ?? "").localeCompare(b.createdAt ?? "") || a.id.localeCompare(b.id));
  const rank = sameYear.findIndex((p) => p.id === payment.id) + 1;
  return `${prefix}-${year}-${String(Math.max(rank, 1)).padStart(4, "0")}`;
}

/** Splits a stored number into its year and sequence, whatever prefix was in use. */
export function parseInvoiceNo(no: string): { year: string; seq: number } | null {
  const m = /-(\d{4})-(\d+)$/.exec(no);
  return m ? { year: m[1], seq: Number(m[2]) } : null;
}

/**
 * The next free number for the payment's year: one more than the highest number already issued
 * (stored, or derived for old rows that have none).
 */
export function nextInvoiceNumber(paidAt: string, all: Numbered[], prefix = "INV"): string {
  const year = dateIST(paidAt).slice(0, 4);
  let max = 0;
  for (const p of all) {
    const parsed = parseInvoiceNo(p.invoiceNo || derivedNumber(p, all, prefix));
    if (parsed && parsed.year === year && parsed.seq > max) max = parsed.seq;
  }
  return `${prefix}-${year}-${String(max + 1).padStart(4, "0")}`;
}
