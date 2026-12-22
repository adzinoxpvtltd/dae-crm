import "server-only";
import "regenerator-runtime/runtime"; // required by fontkit's Devanagari shaper
import fs from "node:fs";
import path from "node:path";
import QRCode from "qrcode";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { ClientSummary } from "./finance";
import { rateFor } from "./finance";
import { gstBreakup } from "./gst";
import { allTerms, type Settings } from "./settings-core";
import type { Client, Payment } from "./types";
import { formatDate, formatDateTime, todayIST } from "./utils";

/**
 * PDF invoices, in English. All text uses the standard PDF font Helvetica (always renders correctly,
 * tiny files). Only if a client or business name contains Hindi letters, that text alone is drawn with
 * Noto Sans Devanagari (bundled in assets/fonts, SIL Open Font License).
 * Helvetica has no rupee sign, so amounts are written as "Rs. 1,000.00".
 */

const money = (n: number) =>
  `Rs. ${new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)}`;

const DEVANAGARI = /[ऀ-ॿ‌‍]/;

/** Helvetica only covers Latin-1: anything else becomes "?" (and the rupee sign becomes "Rs."). */
function latinSafe(ch: string): string {
  if (ch === "₹") return "Rs.";
  const code = ch.codePointAt(0) ?? 0;
  return (code >= 32 && code <= 126) || (code >= 160 && code <= 255) ? ch : "?";
}

let fontCache: Record<string, Buffer> | null = null;
function fontBytes(): Record<string, Buffer> {
  if (!fontCache) {
    const dir = path.join(process.cwd(), "assets", "fonts");
    const read = (f: string) => fs.readFileSync(path.join(dir, f));
    fontCache = {
      devReg: read("NotoSansDevanagari_400Regular.ttf"),
      devBold: read("NotoSansDevanagari_700Bold.ttf"),
    };
  }
  return fontCache;
}

let logoCache: Buffer | null = null;
function logoBytes(): Buffer {
  if (!logoCache) logoCache = fs.readFileSync(path.join(process.cwd(), "public", "brand", "dae-lockup.jpg"));
  return logoCache;
}

interface Fonts { reg: PDFFont; bold: PDFFont; devReg?: PDFFont; devBold?: PDFFont }

const clean = (s: string) => s.replace(/[\r\n\t]+/g, " ").replace(/[\u0000-\u001F\u007F]/g, "");

/** Splits text into Latin and Devanagari runs so each run uses a font that has its glyphs. */
function runs(text: string, bold: boolean, f: Fonts): { t: string; font: PDFFont }[] {
  const latin = bold ? f.bold : f.reg;
  const dev = (bold ? f.devBold : f.devReg) ?? latin;
  const out: { t: string; font: PDFFont }[] = [];
  let curDev: boolean = false;
  for (const ch of clean(text)) {
    const neutral = /[\s.,;:!?()\-/'"|]/.test(ch);
    const isDev: boolean = neutral ? curDev : DEVANAGARI.test(ch);
    const last = out[out.length - 1];
    const c = isDev || (neutral && curDev) ? ch : latinSafe(ch); // text in a Hindi run keeps its own characters
    if (last && isDev === curDev) last.t += c;
    else out.push({ t: c, font: isDev ? dev : latin });
    curDev = isDev;
  }
  return out;
}

const measure = (text: string, size: number, bold: boolean, f: Fonts) =>
  runs(text, bold, f).reduce((w, r) => w + r.font.widthOfTextAtSize(r.t, size), 0);

interface InvoiceLayout {
  title: string;
  number: string;
  meta: [string, string][];
  headerLines: string[];
  billTo: string[];
  lines: { description: string; amount: number }[];
  details: [string, string][];
  totals: [string, string][];
  stamp?: { text: string; color: [number, number, number] };
  /** "Pay by UPI" box with a scannable QR code. */
  pay?: { upiId: string; amount: number; note: string };
  footer: string;
}

const NAVY = rgb(0.04, 0.07, 0.12);
const ACCENT = rgb(0.25, 0.36, 0.96);
const ACCENT_SOFT = rgb(0.93, 0.95, 1);
const INK = rgb(0.07, 0.1, 0.18);
const MUTED = rgb(0.4, 0.45, 0.55);
const LINE = rgb(0.85, 0.87, 0.9);
const ZEBRA = rgb(0.965, 0.97, 0.98);
const HEADER_TEXT = rgb(0.72, 0.78, 0.88);

async function drawQr(page: PDFPage, text: string, x: number, y: number, size: number) {
  const qr = QRCode.create(text, { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  const cell = size / n;
  page.drawRectangle({ x: x - 6, y: y - 6, width: size + 12, height: size + 12, color: rgb(1, 1, 1), borderColor: LINE, borderWidth: 0.8 });
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.modules.get(r, c)) {
        page.drawRectangle({ x: x + c * cell, y: y + size - (r + 1) * cell, width: cell + 0.15, height: cell + 0.15, color: NAVY });
      }
    }
  }
}

async function render(layout: InvoiceLayout, st: Settings): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle(clean(`${layout.title} ${layout.number}`));
  doc.setProducer(clean(st.businessName));
  let page = doc.addPage([595, 842]);

  const needsDev = DEVANAGARI.test(JSON.stringify([layout, st]));
  const bytes = needsDev ? fontBytes() : null;
  const f: Fonts = {
    reg: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
    ...(bytes
      ? {
          devReg: await doc.embedFont(bytes.devReg, { subset: true }),
          devBold: await doc.embedFont(bytes.devBold, { subset: true }),
        }
      : {}),
  };
  const left = 44;
  const right = 595 - 44;
  const H = 842;

  /** Shrinks text (down to 70%) and then adds "..." so nothing runs past its box or off the page. */
  const fit = (raw: string, bold: boolean, size: number, maxWidth: number) => {
    let t = clean(raw);
    let sz = size;
    while (sz > size * 0.7 && measure(t, sz, bold, f) > maxWidth) sz -= 0.5;
    if (measure(t, sz, bold, f) > maxWidth) {
      while (t.length > 1 && measure(`${t}...`, sz, bold, f) > maxWidth) t = t.slice(0, -1);
      t = `${t}...`;
    }
    return { t, sz };
  };
  const draw = (t: string, x: number, y: number, sz: number, bold: boolean, color: ReturnType<typeof rgb>) => {
    let cx = x;
    for (const r of runs(t, bold, f)) {
      page.drawText(r.t, { x: cx, y, size: sz, font: r.font, color });
      cx += r.font.widthOfTextAtSize(r.t, sz);
    }
  };
  const text = (s: string, x: number, y: number, size = 10, bold = false, color = INK, maxWidth = right - x) => {
    const { t, sz } = fit(s, bold, size, maxWidth);
    draw(t, x, y, sz, bold, color);
  };
  const textRight = (s: string, y: number, size = 10, bold = false, color = INK, edge = right, maxWidth = 250) => {
    const { t, sz } = fit(s, bold, size, maxWidth);
    draw(t, edge - measure(t, sz, bold, f), y, sz, bold, color);
  };
  /** Breaks a paragraph into lines that fit `maxWidth`. */
  const wrap = (raw: string, bold: boolean, size: number, maxWidth: number): string[] => {
    const lines: string[] = [];
    let cur = "";
    for (const w of clean(raw).split(" ").filter(Boolean)) {
      const next = cur ? `${cur} ${w}` : w;
      if (!cur || measure(next, size, bold, f) <= maxWidth) cur = next;
      else {
        lines.push(cur);
        cur = w;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  };

  // Header band with the brand logo on a light tile
  page.drawRectangle({ x: 0, y: H - 108, width: 595, height: 108, color: NAVY });
  page.drawRectangle({ x: 0, y: H - 112, width: 595, height: 4, color: ACCENT });
  const logoH = 70;
  const logoW = (logoH * 1065) / 540;
  const logoX = left;
  const logoY = H - 93;
  try {
    const logo = await doc.embedJpg(logoBytes());
    page.drawImage(logo, { x: logoX, y: logoY, width: logoW, height: logoH });
  } catch {
    /* the logo file is missing: the business name below still identifies the invoice */
  }
  const textX = logoX + logoW + 16;
  text(st.businessName.toUpperCase(), textX, H - 52, 14, true, rgb(1, 1, 1), 190);
  layout.headerLines.slice(0, 2).forEach((line, i) => text(line, textX, H - 68 - i * 13, 9, false, HEADER_TEXT, 190));
  textRight(layout.title, H - 44, 9, true, rgb(0.62, 0.7, 1), right, 190);
  textRight(layout.number, H - 62, 13, true, rgb(1, 1, 1), right, 190);
  let my = H - 78;
  for (const [k, v] of layout.meta) {
    textRight(`${k}: ${v}`, my, 9, false, HEADER_TEXT, right, 190);
    my -= 12;
  }

  // Bill to
  let y = H - 150;
  text("BILL TO", left, y, 8, true, MUTED);
  y -= 16;
  layout.billTo.forEach((l, i) => {
    text(l, left, y, i === 0 ? 13 : 10, i === 0, i === 0 ? INK : MUTED);
    y -= i === 0 ? 17 : 13;
  });

  // Line items
  y -= 14;
  page.drawRectangle({ x: left, y: y - 8, width: right - left, height: 24, color: NAVY });
  text("DESCRIPTION", left + 12, y, 8, true, rgb(1, 1, 1));
  textRight("AMOUNT", y, 8, true, rgb(1, 1, 1), right - 12);
  y -= 30;
  layout.lines.forEach((line, i) => {
    if (i % 2 === 0) page.drawRectangle({ x: left, y: y - 9, width: right - left, height: 26, color: ZEBRA });
    const amountText = money(line.amount);
    textRight(amountText, y, 10, true, INK, right - 12, 160);
    text(line.description, left + 12, y, 10, false, INK, right - left - 24 - measure(amountText, 10, true, f) - 16);
    y -= 28;
  });

  // Details
  if (layout.details.length) {
    y -= 8;
    text("DETAILS", left, y, 8, true, MUTED);
    page.drawLine({ start: { x: left + 48, y: y + 3 }, end: { x: right, y: y + 3 }, thickness: 0.5, color: LINE });
    y -= 17;
    for (const [k, v] of layout.details) {
      text(k, left, y, 10, false, MUTED, 140);
      text(v, left + 150, y, 10, true, INK, right - left - 150);
      y -= 16;
    }
  }

  // Totals
  y -= 10;
  layout.totals.forEach(([k, v], i) => {
    const last = i === layout.totals.length - 1;
    const beforeLast = i === layout.totals.length - 2;
    if (last) {
      page.drawRectangle({ x: right - 250, y: y - 10, width: 250, height: 30, color: ACCENT_SOFT, borderColor: ACCENT, borderWidth: 1 });
    }
    text(k, right - 240, y, last ? 11 : 10, last, INK, 130);
    textRight(v, y, last ? 13 : 10, true, INK, right - 10, 120);
    // The highlighted last row needs extra room so its box does not cover the row above.
    y -= last ? 34 : beforeLast ? 32 : 19;
  });

  if (layout.stamp) {
    const [r, g, b] = layout.stamp.color;
    text(layout.stamp.text, left, y + 6, 24, true, rgb(r, g, b));
  }

  // Pay by UPI box
  if (layout.pay) {
    const boxY = 118;
    page.drawRectangle({ x: left, y: boxY, width: right - left, height: 116, color: ZEBRA, borderColor: LINE, borderWidth: 0.8 });
    text("PAY BY UPI", left + 16, boxY + 94, 9, true, MUTED);
    text(layout.pay.upiId, left + 16, boxY + 72, 15, true, INK, 330);
    text(`Amount: ${money(layout.pay.amount)}`, left + 16, boxY + 52, 10, false, INK, 330);
    text(layout.pay.note, left + 16, boxY + 32, 9, false, MUTED, 330);
    text("Scan with any UPI app", left + 16, boxY + 18, 8, false, MUTED);
    const upi = `upi://pay?pa=${encodeURIComponent(layout.pay.upiId)}&pn=${encodeURIComponent(st.businessName)}&am=${layout.pay.amount.toFixed(2)}&cu=INR`;
    await drawQr(page, upi, right - 98, boxY + 10, 88);
  }

  // Refund policy (printed on every invoice and receipt)
  page.drawRectangle({ x: left, y: 76, width: right - left, height: 28, color: ACCENT_SOFT, borderColor: LINE, borderWidth: 0.6 });
  text("REFUND POLICY", left + 12, 86, 8, true, ACCENT);
  text(st.refundPolicy, left + 100, 86, 10, true, INK, 230);
  textRight("Terms and monthly work timeline: see page 2", 86, 8, false, MUTED, right - 12, 190);

  // Footer
  page.drawLine({ start: { x: left, y: 66 }, end: { x: right, y: 66 }, thickness: 0.6, color: LINE });
  text(layout.footer, left, 50, 9, false, MUTED, right - left);
  text("This is a computer generated document and needs no signature.", left, 37, 8, false, MUTED);
  textRight("Page 1 of 2", 50, 8, false, MUTED);

  // ---- Page 2: service terms and the monthly work timeline
  page = doc.addPage([595, 842]);
  page.drawRectangle({ x: 0, y: H - 70, width: 595, height: 70, color: NAVY });
  page.drawRectangle({ x: 0, y: H - 74, width: 595, height: 4, color: ACCENT });
  text(st.businessName.toUpperCase(), left, H - 34, 14, true, rgb(1, 1, 1), 300);
  text(`Terms for ${layout.number}`, left, H - 52, 9, false, HEADER_TEXT, 300);
  textRight("SERVICE TERMS & MONTHLY WORK TIMELINE", H - 34, 9, true, rgb(0.62, 0.7, 1), right, 230);

  let y2 = H - 108;
  const section = (title: string) => {
    text(title, left, y2, 9, true, ACCENT);
    y2 -= 6;
    page.drawLine({ start: { x: left, y: y2 }, end: { x: right, y: y2 }, thickness: 0.6, color: LINE });
    y2 -= 14;
  };

  section("MONTHLY WORK TIMELINE (a month starts on the payment date)");
  st.timeline.forEach((row, i) => {
    const lines = wrap(row.work, false, 9, right - left - 112);
    const h = lines.length * 12 + 10;
    if (i % 2 === 0) page.drawRectangle({ x: left, y: y2 - h + 4, width: right - left, height: h, color: ZEBRA });
    text(row.when, left + 10, y2 - 8, 9, true, INK, 80);
    lines.forEach((l, k) => draw(l, left + 100, y2 - 8 - k * 12, 9, false, INK));
    y2 -= h;
  });

  y2 -= 22;
  section("WHAT HAPPENS AFTER YOU PAY");
  st.afterPayment.forEach((item, i) => {
    const lines = wrap(item, false, 9, right - left - 24);
    text(`${i + 1}.`, left + 4, y2, 9, true, ACCENT, 16);
    lines.forEach((l, k) => draw(l, left + 24, y2 - k * 12, 9, false, INK));
    y2 -= lines.length * 12 + 6;
  });

  y2 -= 16;
  section("TERMS");
  allTerms(st).forEach((item) => {
    const strong = item.startsWith("Refund policy");
    const lines = wrap(item, strong, 9, right - left - 24);
    draw("-", left + 8, y2, 9, true, ACCENT);
    lines.forEach((l, k) => draw(l, left + 24, y2 - k * 12, 9, strong, INK));
    y2 -= lines.length * 12 + 6;
  });

  page.drawLine({ start: { x: left, y: 66 }, end: { x: right, y: 66 }, thickness: 0.6, color: LINE });
  text("These terms apply to the payment on this invoice. Please contact us if anything is unclear.", left, 50, 9, false, MUTED, right - left - 70);
  textRight("Page 2 of 2", 50, 8, false, MUTED);

  return doc.save();
}

const headerLines = (st: Settings) => {
  const lines: string[] = [];
  if (st.businessPhone) lines.push(`Phone: ${st.businessPhone}`);
  if (st.businessGstin && st.gstRate > 0) lines.push(`GSTIN: ${st.businessGstin}`);
  return lines;
};

const billTo = (c: Client) => [
  c.name,
  ...(c.business ? [c.business] : []),
  `Mobile: ${c.mobile}`,
  ...(c.email ? [c.email] : []),
  ...(c.gstin ? [`GSTIN: ${c.gstin}`] : []),
];

/** GST rows for the totals box, or nothing when GST is not set up. */
function gstRows(amount: number, c: Client, st: Settings): [string, string][] {
  const g = gstBreakup(amount, st.gstRate, st.businessGstin, c.gstin);
  if (!g) return [];
  return [["Taxable value", money(g.taxable)], ...g.lines.map((l) => [l.label, money(l.amount)] as [string, string])];
}

export async function paymentInvoicePdf(opts: {
  payment: Payment;
  client: Client;
  summary: ClientSummary;
  recordedBy: string;
  number: string;
  settings: Settings;
}): Promise<Uint8Array> {
  const { payment: p, client: c, summary: s, settings: st } = opts;
  const voided = p.status === "void";
  const details: [string, string][] = [
    ["Payment date & time", formatDateTime(p.paidAt)],
    ["Payment method", p.method],
  ];
  if (p.upiName) details.push(["UPI payer name", p.upiName]);
  if (p.upiId) details.push(["UPI ID", p.upiId]);
  if (p.reference) details.push(["Transaction reference", p.reference]);
  details.push(["Recorded by", opts.recordedBy || "-"]);
  if (voided) details.push(["Void reason", p.voidReason]);

  return render({
    title: st.gstRate > 0 ? "TAX INVOICE / RECEIPT" : "PAYMENT INVOICE / RECEIPT",
    number: opts.number,
    meta: [["Date", formatDate(p.paidAt.slice(0, 10))], ["Client ID", c.id]],
    headerLines: headerLines(st),
    billTo: billTo(c),
    lines: [{
      description: `${c.service || "Digital marketing services"} (${s.monthly ? "monthly plan" : "one-time"})`,
      amount: p.amount,
    }],
    details,
    totals: [
      ...gstRows(p.amount, c, st),
      ["Amount received", money(p.amount)],
      ["Balance outstanding", money(s.outstanding)],
      [voided ? "Status" : "Payment status", voided ? "VOID" : s.outstanding > 0 ? "PART PAYMENT" : "PAID"],
    ],
    stamp: voided ? { text: "VOIDED", color: [0.8, 0.15, 0.15] } : undefined,
    footer: `Thank you for choosing ${st.businessName}.`,
  }, st);
}

export async function dueInvoicePdf(opts: { client: Client; summary: ClientSummary; settings: Settings }): Promise<Uint8Array> {
  const { client: c, summary: s, settings: st } = opts;
  const today = todayIST();
  const dueNow = s.outstanding > 0;
  const amount = dueNow ? s.outstanding : s.nextAmount;
  const upiId = st.businessUpiId;
  const dueText = s.nextDue ? formatDate(s.nextDue) : "the due date";
  return render({
    title: st.gstRate > 0 ? "TAX INVOICE (DUE)" : "PAYMENT DUE INVOICE",
    number: `DUE-${c.id}-${today.replace(/-/g, "")}`,
    meta: [["Date", formatDate(today)], ["Due date", s.nextDue ? formatDate(s.nextDue) : "-"]],
    headerLines: headerLines(st),
    billTo: billTo(c),
    lines: [{
      description: s.monthly
        ? `${c.service || "Digital marketing services"} - monthly plan (${money(rateFor(c, today))} / month)`
        : `${c.service || "Digital marketing services"} - one-time`,
      amount,
    }],
    details: [
      ["Setup date & time", formatDateTime(c.setupAt)],
      ["Billing", s.monthly ? `Monthly, due on day ${Number(c.dueDate.slice(8, 10))} of each month` : "One-time"],
      ["Billed so far", money(s.total)],
      ["Received so far", money(s.received)],
    ],
    totals: [...gstRows(amount, c, st), [dueNow ? "Amount due now" : "Next amount due", money(amount)]],
    pay: upiId && amount > 0 ? { upiId, amount, note: `Please pay by ${dueText} and share the payment screenshot.` } : undefined,
    footer: `Please pay by ${dueText} and share the payment details with ${st.businessName}.`,
  }, st);
}
