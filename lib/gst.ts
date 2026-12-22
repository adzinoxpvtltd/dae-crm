import { round2 } from "./utils";

export interface GstLine { label: string; amount: number }
export interface GstBreakup { taxable: number; lines: GstLine[]; total: number }

const stateCode = (gstin: string) => gstin.trim().slice(0, 2);

/**
 * Splits a GST-inclusive amount into taxable value and tax.
 * Same state (or unknown) -> CGST + SGST halves. Different state codes -> IGST.
 * Returns null when GST is not enabled (rate 0).
 */
export function gstBreakup(amount: number, ratePercent: number, businessGstin: string, clientGstin: string): GstBreakup | null {
  if (!(ratePercent > 0)) return null;
  const taxable = round2(amount / (1 + ratePercent / 100));
  const tax = round2(amount - taxable);
  const interState = businessGstin && clientGstin && stateCode(businessGstin) !== stateCode(clientGstin);
  const lines: GstLine[] = interState
    ? [{ label: `IGST @ ${ratePercent}%`, amount: tax }]
    : [
        { label: `CGST @ ${ratePercent / 2}%`, amount: round2(tax / 2) },
        { label: `SGST @ ${ratePercent / 2}%`, amount: round2(tax - round2(tax / 2)) },
      ];
  return { taxable, lines, total: amount };
}
