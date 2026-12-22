import "server-only";
import "regenerator-runtime/runtime"; // required by fontkit's Devanagari shaper
import fs from "node:fs";
import path from "node:path";
import QRCode from "qrcode";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, StandardFonts, degrees, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { ClientSummary } from "./finance";
import { rateFor } from "./finance";
import { gstBreakup } from "./gst";
import { allTerms, type Settings } from "./settings-core";
import type { Client, Payment } from "./types";
import { formatDate, formatDateTime, serviceName, todayIST } from "./utils";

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
const PUNCT: Record<string, string> = { "\u2018": "'", "\u2019": "'", "\u201C": '"', "\u201D": '"', "\u2013": "-", "\u2014": "-", "\u2026": "...", "\u2022": "-", "\u20AC": "EUR" };
function latinSafe(ch: string): string {
  if (ch === "₹") return "Rs.";
  if (PUNCT[ch]) return PUNCT[ch];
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
  if (!logoCache) logoCache = fs.readFileSync(path.join(process.cwd(), "public", "brand", "dae-mark-clean.png"));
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

const NAVY = rgb(0.031, 0.039, 0.051);
const INDIGO = rgb(0.098, 0.118, 0.145);
const ACCENT = rgb(0.49, 0.39, 0.21); // bronze: readable on white paper
const ACCENT_SOFT = rgb(0.973, 0.953, 0.914);
const INK = rgb(0.07, 0.1, 0.18);
const MUTED = rgb(0.4, 0.45, 0.55);
const LINE = rgb(0.89, 0.865, 0.815);
const ZEBRA = rgb(0.978, 0.972, 0.96);
const HEADER_TEXT = rgb(0.77, 0.76, 0.73);
const BRAND_STOPS: [number, number, number][] = [[0.624, 0.525, 0.365], [0.91, 0.84, 0.714], [0.624, 0.525, 0.365]];

const mix = (a: [number, number, number], b: [number, number, number], t: number) =>
  rgb(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);

/** Horizontal gradient drawn as thin strips (PDF has no simple gradient in pdf-lib). */
function gradientRect(page: PDFPage, x: number, y: number, w: number, h: number, stops: [number, number, number][], steps = 48) {
  const seg = stops.length - 1;
  const sw = w / steps;
  for (let i = 0; i < steps; i++) {
    const t = (i / (steps - 1)) * seg;
    const k = Math.min(seg - 1, Math.floor(t));
    page.drawRectangle({ x: x + i * sw, y, width: sw + 0.6, height: h, color: mix(stops[k], stops[k + 1], t - k) });
  }
}

/** Rounded rectangle. (x, y) is the bottom-left corner like drawRectangle. */
function roundRect(page: PDFPage, x: number, y: number, w: number, h: number, r: number, opts: { color?: ReturnType<typeof rgb>; border?: ReturnType<typeof rgb>; borderWidth?: number }) {
  const rr = Math.min(r, w / 2, h / 2);
  const d = `M ${rr},0 H ${w - rr} A ${rr},${rr} 0 0 1 ${w},${rr} V ${h - rr} A ${rr},${rr} 0 0 1 ${w - rr},${h} H ${rr} A ${rr},${rr} 0 0 1 0,${h - rr} V ${rr} A ${rr},${rr} 0 0 1 ${rr},0 Z`;
  page.drawSvgPath(d, { x, y: y + h, color: opts.color, borderColor: opts.border, borderWidth: opts.borderWidth ?? 0 });
}

async function drawQr(page: PDFPage, text: string, x: number, y: number, size: number) {
  const qr = QRCode.create(text, { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  const cell = size / n;
  roundRect(page, x - 7, y - 7, size + 14, size + 14, 8, { color: rgb(1, 1, 1), border: LINE, borderWidth: 0.8 });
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
      const chars = Array.from(t);
      while (chars.length > 1 && measure(`${chars.join("")}...`, sz, bold, f) > maxWidth) chars.pop();
      t = `${chars.join("")}...`;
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
    const pieces: string[] = [];
    for (const w of clean(raw).split(" ").filter(Boolean)) {
      if (measure(w, size, bold, f) <= maxWidth) { pieces.push(w); continue; }
      let chunk = "";
      for (const ch of Array.from(w)) {
        if (chunk && measure(chunk + ch, size, bold, f) > maxWidth) { pieces.push(chunk); chunk = ""; }
        chunk += ch;
      }
      if (chunk) pieces.push(chunk);
    }
    for (const w of pieces) {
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
  /** Wrapped lines, at most `max`: anything left over goes into the last line, where `text` shrinks or cuts it. */
  const block = (raw: string, bold: boolean, size: number, maxWidth: number, max: number): string[] => {
    const l = wrap(raw, bold, size, maxWidth);
    return l.length > max ? [...l.slice(0, max - 1), l.slice(max - 1).join(" ")] : l;
  };

  // Header: deep gradient band, transparent brand mark, brand-gradient edge
  gradientRect(page, 0, H - 128, 595, 128, [[0.031, 0.039, 0.051], [0.063, 0.075, 0.094], [0.098, 0.118, 0.145]], 32);
  gradientRect(page, 0, H - 132, 595, 4, BRAND_STOPS, 60);
  const markW = 92;
  const markH = (markW * 186) / 578;
  try {
    const mark = await doc.embedPng(logoBytes());
    page.drawImage(mark, { x: left, y: H - 56, width: markW, height: markH });
  } catch {
    /* the logo file is missing: the business name below still identifies the invoice */
  }
  // A long business name takes two smaller lines instead of being cut off.
  const oneLine = measure(st.businessName.toUpperCase(), 13, true, f) <= 250;
  const nameLines = oneLine ? [st.businessName.toUpperCase()] : block(st.businessName.toUpperCase(), true, 10.5, 250, 2);
  const nameTop = nameLines.length > 1 ? H - 79 : H - 84;
  nameLines.forEach((l, i) => text(l, left, nameTop - i * 13, oneLine ? 13 : 10.5, true, rgb(1, 1, 1), 250));
  const contactTop = nameTop - (nameLines.length - 1) * 13 - 15;
  layout.headerLines.slice(0, 2).forEach((line, i) => text(line, left, contactTop - i * (nameLines.length > 1 ? 11 : 12), 9, false, HEADER_TEXT, 250));
  roundRect(page, right - 190, H - 52, 190, 22, 11, { color: rgb(1, 1, 1), border: rgb(1, 1, 1) });
  const pill = fit(layout.title, true, 8.5, 172);
  draw(pill.t, right - 95 - measure(pill.t, pill.sz, true, f) / 2, H - 45, pill.sz, true, ACCENT);
  textRight(layout.number, H - 78, 15, true, rgb(1, 1, 1), right, 250);
  let my = H - 96;
  for (const [k, v] of layout.meta) {
    textRight(`${k}: ${v}`, my, 9, false, HEADER_TEXT, right, 220);
    my -= 12;
  }

  // Two cards: billed to / details
  const cardTop = H - 158;
  const gap = 14;
  const cw = (right - left - gap) / 2;
  // Long values wrap inside their card, and both cards grow to the taller of the two.
  const billRows = layout.billTo.map((l, i) => block(l, i === 0, i === 0 ? 13 : 9.5, cw - 28, 3));
  // A value too long for its column moves below the label and uses the full card width.
  const detailRows = layout.details.map(([k, v]) => {
    const stacked = wrap(v, true, 9, cw - 28 - 98).length > 2;
    const lines = stacked ? block(v, true, 9, cw - 28, 8) : wrap(v, true, 9, cw - 28 - 98);
    return { k, stacked, lines, h: 15 + (lines.length - (stacked ? 0 : 1)) * 11 };
  });
  const billH = 43 + billRows.reduce((h, lines, i) => h + lines.length * (i === 0 ? 15 : 12) + (i === 0 ? 3 : 1), 0);
  const detH = 46 + detailRows.reduce((h, r) => h + r.h, 0);
  const ch = Math.max(billH, detH, 86);
  roundRect(page, left, cardTop - ch, cw, ch, 10, { color: ZEBRA, border: LINE, borderWidth: 0.7 });
  roundRect(page, left + cw + gap, cardTop - ch, cw, ch, 10, { color: ZEBRA, border: LINE, borderWidth: 0.7 });
  page.drawRectangle({ x: left + 14, y: cardTop - 10, width: 18, height: 2, color: ACCENT });
  page.drawRectangle({ x: left + cw + gap + 14, y: cardTop - 10, width: 18, height: 2, color: ACCENT });
  text("BILLED TO", left + 14, cardTop - 26, 8, true, MUTED);
  let by = cardTop - 46;
  billRows.forEach((lines, i) => {
    lines.forEach((l) => {
      text(l, left + 14, by, i === 0 ? 13 : 9.5, i === 0, i === 0 ? INK : MUTED, cw - 28);
      by -= i === 0 ? 15 : 12;
    });
    by -= i === 0 ? 3 : 1;
  });
  if (layout.details.length) {
    const dx = left + cw + gap + 14;
    text("DETAILS", dx, cardTop - 26, 8, true, MUTED);
    let dy = cardTop - 44;
    for (const { k, stacked, lines, h } of detailRows) {
      text(k, dx, dy, 8.5, false, MUTED, 92);
      lines.forEach((l, n) => text(l, stacked ? dx : dx + 98, dy - (stacked ? n + 1 : n) * 11, 9, true, INK, stacked ? cw - 28 : cw - 28 - 98));
      dy -= h;
    }
  }

  // Line items
  let y = cardTop - ch - 30;
  roundRect(page, left, y - 9, right - left, 26, 8, { color: NAVY });
  text("DESCRIPTION", left + 14, y, 8, true, rgb(1, 1, 1));
  textRight("AMOUNT", y, 8, true, rgb(1, 1, 1), right - 14);
  y -= 32;
  layout.lines.forEach((line, i) => {
    const amountText = money(line.amount);
    const descW = right - left - 28 - measure(amountText, 10.5, true, f) - 16;
    const dl = wrap(line.description, false, 10, descW).slice(0, 2);
    const rowH = dl.length > 1 ? 40 : 28;
    if (i % 2 === 0) roundRect(page, left, y - rowH + 18, right - left, rowH, 6, { color: ZEBRA });
    textRight(amountText, y, 10.5, true, INK, right - 14, 160);
    dl.forEach((l, k) => draw(l, left + 14, y - k * 12, 10, false, INK));
    y -= dl.length > 1 ? 42 : 30;
  });

  // Totals card
  y -= 6;
  const isMain = (k: string) => /^(Amount received|Amount due now|Next amount due)$/.test(k);
  const isStatus = (k: string) => /status$/i.test(k);
  const heights = layout.totals.map(([k]) => (isMain(k) ? 40 : isStatus(k) ? 34 : 19));
  const tw = 270;
  const tx = right - tw;
  const th = heights.reduce((a, b) => a + b, 0) + 8;
  roundRect(page, tx, y - th + 12, tw, th, 10, { color: rgb(1, 1, 1), border: LINE, borderWidth: 0.8 });
  let ty = y;
  layout.totals.forEach(([k, v], i) => {
    const h = heights[i];
    if (isMain(k)) {
      gradientRect(page, tx + 8, ty - 22, tw - 16, 34, [[0.031, 0.039, 0.051], [0.063, 0.075, 0.094], [0.098, 0.118, 0.145]], 32);
      text(k, tx + 20, ty - 7, 10, true, rgb(1, 1, 1), 120);
      textRight(v, ty - 8, 14, true, rgb(1, 1, 1), right - 20, 130);
    } else if (isStatus(k)) {
      const good = v === "PAID";
      const bad = v === "VOID";
      const col = bad ? rgb(0.8, 0.15, 0.15) : good ? rgb(0.05, 0.58, 0.4) : rgb(0.8, 0.5, 0.05);
      const bg = bad ? rgb(1, 0.93, 0.93) : good ? rgb(0.9, 0.98, 0.94) : rgb(1, 0.96, 0.88);
      text(k, tx + 16, ty - 8, 9, false, MUTED, 110);
      const w = measure(v, 9, true, f) + 24;
      roundRect(page, right - 14 - w, ty - 14, w, 20, 10, { color: bg, border: col, borderWidth: 0.8 });
      draw(v, right - 14 - w + 12, ty - 8, 9, true, col);
    } else {
      text(k, tx + 16, ty - 2, 9.5, false, MUTED, 130);
      textRight(v, ty - 2, 10, true, INK, right - 16, 120);
    }
    ty -= h;
  });
  y = ty - 14;

  if (layout.stamp) {
    const [r, g, b] = layout.stamp.color;
    page.drawText(layout.stamp.text, { x: left + 20, y: y + th - 62, size: 46, font: f.bold, color: rgb(r, g, b), opacity: 0.22, rotate: degrees(12) });
  }

  // A long refund policy gets the full width and a taller box, so it is never cut off mid-sentence.
  const shortRp = wrap(st.refundPolicy, true, 9, 236);
  const longRp = shortRp.length > 2;
  const rp = longRp ? block(st.refundPolicy, true, 8.5, right - left - 112, 4) : shortRp;
  const rpH = longRp ? Math.max(28, rp.length * 10 + 8) : 28;

  // Pay by UPI box
  if (layout.pay) {
    const boxY = Math.max(118, 76 + rpH + 8);
    roundRect(page, left, boxY, right - left, 116, 12, { color: ZEBRA, border: LINE, borderWidth: 0.8 });
    page.drawRectangle({ x: left, y: boxY + 18, width: 3, height: 80, color: ACCENT });
    text("PAY BY UPI", left + 16, boxY + 94, 9, true, MUTED);
    text(layout.pay.upiId, left + 16, boxY + 72, 15, true, INK, 330);
    text(`Amount: ${money(layout.pay.amount)}`, left + 16, boxY + 52, 10, false, INK, 330);
    text(layout.pay.note, left + 16, boxY + 32, 9, false, MUTED, 330);
    text("Scan with any UPI app", left + 16, boxY + 18, 8, false, MUTED);
    const upi = `upi://pay?pa=${encodeURIComponent(layout.pay.upiId)}&pn=${encodeURIComponent(st.businessName)}&am=${layout.pay.amount.toFixed(2)}&cu=INR`;
    await drawQr(page, upi, right - 98, boxY + 10, 88);
  }

  // Refund policy (printed on every invoice and receipt)
  roundRect(page, left, 76, right - left, rpH, 8, { color: ACCENT_SOFT, border: LINE, borderWidth: 0.6 });
  text("REFUND POLICY", left + 12, 76 + rpH / 2 - 4, 8, true, ACCENT);
  if (longRp) {
    const top = 76 + rpH / 2 + (rp.length - 1) * 5 - 3;
    rp.forEach((l, k) => text(l, left + 100, top - k * 10, 8.5, true, INK, right - left - 112));
  } else {
    rp.forEach((l, k) => draw(l, left + 100, (rp.length > 1 ? 91 : 86) - k * 11, 9, true, INK));
    textRight("Terms and monthly plan schedule: see page 2", 86, 8, false, MUTED, right - 12, 190);
  }

  // Footer
  gradientRect(page, left, 65, right - left, 1.5, BRAND_STOPS, 48);
  const footer = block(layout.footer, false, 9, right - left - 70, 2);
  footer.forEach((l, k) => text(l, left, 52 - k * 11, 9, false, MUTED, right - left - 70));
  text("This is a computer generated document and needs no signature.", left, footer.length > 1 ? 28 : 37, 8, false, MUTED);

  // ---- Page 2 (and following pages if the terms are long): terms and the monthly plan schedule
  page = doc.addPage([595, 842]);
  gradientRect(page, 0, H - 70, 595, 70, [[0.031, 0.039, 0.051], [0.063, 0.075, 0.094], [0.098, 0.118, 0.145]], 32);
  gradientRect(page, 0, H - 74, 595, 4, BRAND_STOPS, 60);
  const termsName = block(st.businessName.toUpperCase(), true, 12, 270, 2);
  if (termsName.length > 1) termsName.forEach((l, k) => text(l, left, H - 28 - k * 14, 12, true, rgb(1, 1, 1), 270));
  else text(st.businessName.toUpperCase(), left, H - 34, 14, true, rgb(1, 1, 1), 300);
  text(`Terms for ${layout.number}`, left, termsName.length > 1 ? H - 58 : H - 52, 9, false, HEADER_TEXT, 300);
  textRight("TERMS & MONTHLY PLAN SCHEDULE", H - 34, 9, true, rgb(0.84, 0.753, 0.604), right, 230);

  let y2 = H - 108;
  /** Starts a continuation page when the next block would run into the footer. */
  const ensure = (h: number) => {
    if (y2 - h >= 84) return;
    gradientRect(page, left, 65, right - left, 1.5, BRAND_STOPS, 48);
    page = doc.addPage([595, 842]);
    gradientRect(page, 0, H - 44, 595, 44, [[0.031, 0.039, 0.051], [0.063, 0.075, 0.094], [0.098, 0.118, 0.145]], 32);
    gradientRect(page, 0, H - 48, 595, 4, BRAND_STOPS, 60);
    text(`${st.businessName.toUpperCase()}  |  Terms for ${layout.number} (continued)`, left, H - 28, 10, true, rgb(1, 1, 1), right - left);
    y2 = H - 84;
  };
  const section = (title: string) => {
    ensure(48);
    page.drawRectangle({ x: left, y: y2 - 3, width: 3, height: 13, color: ACCENT });
    text(title, left + 10, y2, 9.5, true, INK);
    y2 -= 8;
    page.drawLine({ start: { x: left, y: y2 }, end: { x: right, y: y2 }, thickness: 0.6, color: LINE });
    y2 -= 14;
  };

  section("MONTHLY PLAN SCHEDULE (a month starts on the payment date)");
  st.timeline.forEach((row, i) => {
    const lines = wrap(row.work, false, 9, right - left - 112);
    const h = lines.length * 12 + 10;
    ensure(h);
    if (i % 2 === 0) roundRect(page, left, y2 - h + 4, right - left, h, 6, { color: ZEBRA });
    text(row.when, left + 10, y2 - 8, 9, true, INK, 80);
    lines.forEach((l, k) => draw(l, left + 100, y2 - 8 - k * 12, 9, false, INK));
    y2 -= h;
  });

  y2 -= 22;
  section("WHAT HAPPENS AFTER YOU PAY");
  st.afterPayment.forEach((item, i) => {
    const lines = wrap(item, false, 9, right - left - 24);
    ensure(lines.length * 12 + 6);
    text(`${i + 1}.`, left + 4, y2, 9, true, ACCENT, 16);
    lines.forEach((l, k) => draw(l, left + 24, y2 - k * 12, 9, false, INK));
    y2 -= lines.length * 12 + 6;
  });

  y2 -= 16;
  section("TERMS");
  allTerms(st).forEach((item) => {
    const strong = item.startsWith("Refund policy");
    const lines = wrap(item, strong, 9, right - left - 24);
    ensure(lines.length * 12 + 6);
    draw("-", left + 8, y2, 9, true, ACCENT);
    lines.forEach((l, k) => draw(l, left + 24, y2 - k * 12, 9, strong, INK));
    y2 -= lines.length * 12 + 6;
  });

  gradientRect(page, left, 65, right - left, 1.5, BRAND_STOPS, 48);
  text("These terms apply to the payment on this invoice. Please contact us if anything is unclear.", left, 50, 9, false, MUTED, right - left - 70);

  // "Page x of N" on every page, now that the real page count is known.
  const all = doc.getPages();
  all.forEach((pg, i) => {
    page = pg;
    textRight(`Page ${i + 1} of ${all.length}`, 50, 8, false, MUTED);
  });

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
    title: voided ? "VOIDED RECEIPT" : st.gstRate > 0 && st.businessGstin ? "TAX INVOICE / RECEIPT" : "PAYMENT INVOICE / RECEIPT",
    number: opts.number,
    meta: [["Date", formatDate(p.paidAt.slice(0, 10))], ["Client ID", c.id]],
    headerLines: headerLines(st),
    billTo: billTo(c),
    lines: [{
      description: `${serviceName(c.service)} - ${s.monthly ? "Monthly Plan" : "One-time"}`,
      amount: p.amount,
    }],
    details,
    totals: [
      ...gstRows(p.amount, c, st),
      [voided ? "Amount (voided)" : "Amount received", money(p.amount)],
      ["Balance after this payment", money(s.outstanding)],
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
  const late = dueNow && !!s.nextDue && s.nextDue < today;
  const payLine = late ? `This amount was due on ${dueText}. Please pay now and share the payment screenshot.` : `Please pay by ${dueText} and share the payment screenshot.`;
  return render({
    title: st.gstRate > 0 && st.businessGstin ? "TAX INVOICE (DUE)" : "PAYMENT DUE INVOICE",
    number: `DUE-${c.id}-${today.replace(/-/g, "")}`,
    meta: [["Date", formatDate(today)], ["Due date", s.nextDue ? formatDate(s.nextDue) : "-"]],
    headerLines: headerLines(st),
    billTo: billTo(c),
    lines: [{
      description: s.monthly
        ? `${serviceName(c.service)} - Monthly Plan (${money(rateFor(c, s.nextDue || today))} / month)`
        : `${serviceName(c.service)} - One-time`,
      amount,
    }],
    details: [
      ["Setup date & time", formatDateTime(c.setupAt)],
      ["Billing", s.monthly ? `Monthly, day ${Number(c.dueDate.slice(8, 10))} of each month` : "One-time"],
      ["Billed so far", money(s.total)],
      ["Received so far", money(s.received)],
    ],
    totals: [...gstRows(amount, c, st), [dueNow ? "Amount due now" : "Next amount due", money(amount)]],
    pay: upiId && amount > 0 ? { upiId, amount, note: payLine } : undefined,
    footer: late ? `This amount was due on ${dueText}. Please pay now and share the payment details with ${st.businessName}.` : `Please pay by ${dueText} and share the payment details with ${st.businessName}.`,
  }, st);
}
