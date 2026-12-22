export const businessName = () => process.env.BUSINESS_NAME?.trim() || "Digital Ads Expert";

/** Optional: your receiving UPI ID. When set, due invoices carry a "Pay by UPI" QR code. */
export const businessUpiId = () => process.env.BUSINESS_UPI_ID?.trim() || "";
export const businessPhone = () => process.env.BUSINESS_PHONE?.trim() || "";

/** Optional GST setup. GST_RATE (for example 18) turns on GST lines. Amounts are treated as GST-inclusive. */
export const businessGstin = () => process.env.BUSINESS_GSTIN?.trim().toUpperCase() || "";
export const gstRate = () => {
  const n = Number(process.env.GST_RATE);
  return Number.isFinite(n) && n > 0 && n < 100 ? n : 0;
};
export const invoicePrefix = () => (process.env.INVOICE_PREFIX?.trim() || "INV").replace(/[^A-Za-z0-9-]/g, "").slice(0, 12) || "INV";

/** Printed on every receipt and invoice. Edit the wording in lib/terms.ts. */
export { REFUND_POLICY } from "./terms";
