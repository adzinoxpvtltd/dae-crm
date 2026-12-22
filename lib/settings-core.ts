import { AFTER_PAYMENT, EXTRA_TERMS, REFUND_POLICY, TIMELINE } from "./terms";

/**
 * Business settings the owner can edit in the app (Settings page). Values are stored in the
 * "Settings" sheet tab. Anything not saved there falls back to the environment variables and
 * to the default wording in lib/terms.ts.
 */
export interface Settings {
  businessName: string;
  businessPhone: string;
  businessUpiId: string;
  businessGstin: string;
  /** GST percentage, 0 = GST off */
  gstRate: number;
  invoicePrefix: string;
  refundPolicy: string;
  timeline: { when: string; work: string }[];
  afterPayment: string[];
  /** Extra terms. The refund policy line is added automatically at the top. */
  terms: string[];
}

export const SETTING_KEYS = [
  "businessName", "businessPhone", "businessUpiId", "businessGstin", "gstRate", "invoicePrefix",
  "refundPolicy", "timeline", "afterPayment", "terms",
] as const;
export type SettingKey = (typeof SETTING_KEYS)[number];

/** One item per line, empty lines dropped. */
export const parseLines = (text: string): string[] =>
  text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

/** "Day 1 to 2 | What happens" per line. */
export function parseTimeline(text: string): { when: string; work: string }[] {
  return parseLines(text).flatMap((line) => {
    const i = line.indexOf("|");
    if (i < 1) return [];
    const when = line.slice(0, i).trim();
    const work = line.slice(i + 1).trim();
    return when && work ? [{ when, work }] : [];
  });
}

export const timelineToText = (rows: { when: string; work: string }[]) =>
  rows.map((r) => `${r.when} | ${r.work}`).join("\n");

type Env = Record<string, string | undefined>;

/** Merges saved values over the environment and the built-in defaults. */
export function resolveSettings(saved: Record<string, string>, env: Env = process.env): Settings {
  const pick = (key: SettingKey, fallback: string) => (saved[key] !== undefined && saved[key] !== "" ? saved[key] : fallback);
  // Optional fields: once the owner has saved the field (even empty), that choice wins over the environment.
  const pickOpt = (key: SettingKey, fallback: string) => (saved[key] !== undefined ? saved[key] : fallback);
  const envRate = Number(env.GST_RATE);
  const rate = Number(saved.gstRate !== undefined ? saved.gstRate || 0 : Number.isFinite(envRate) ? envRate : 0);

  const timeline = saved.timeline ? parseTimeline(saved.timeline) : TIMELINE;
  return {
    businessName: pick("businessName", env.BUSINESS_NAME?.trim() || "Digital Ads Expert"),
    businessPhone: pickOpt("businessPhone", env.BUSINESS_PHONE?.trim() || ""),
    businessUpiId: pickOpt("businessUpiId", env.BUSINESS_UPI_ID?.trim() || ""),
    businessGstin: pickOpt("businessGstin", env.BUSINESS_GSTIN?.trim().toUpperCase() || ""),
    gstRate: Number.isFinite(rate) && rate > 0 && rate < 100 ? rate : 0,
    invoicePrefix: (pick("invoicePrefix", env.INVOICE_PREFIX?.trim() || "INV")).replace(/[^A-Za-z0-9-]/g, "").slice(0, 12) || "INV",
    refundPolicy: pick("refundPolicy", REFUND_POLICY),
    timeline: timeline.length ? timeline : TIMELINE,
    afterPayment: saved.afterPayment ? parseLines(saved.afterPayment) : AFTER_PAYMENT,
    terms: saved.terms ? parseLines(saved.terms) : EXTRA_TERMS,
  };
}

/** Terms printed on invoices: the refund policy first, then the rest. */
export const allTerms = (s: Settings): string[] => [`Refund policy: ${s.refundPolicy}`, ...s.terms];
