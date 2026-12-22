import { parseCsv } from "./csv";
import type { NewClient } from "./db";
import { clientSchema } from "./validation";
import { normalizeMobile } from "./utils";

export const MAX_IMPORT_ROWS = 300;

export const CSV_HEADERS = [
  "name", "mobile", "whatsapp", "email", "business", "service", "billing_type", "monthly_amount",
  "total_amount", "first_due_date", "setup_date", "assigned_to_email", "gst_number", "stage", "notes",
];

export const CSV_TEMPLATE = [
  CSV_HEADERS.join(","),
  'Ravi Kumar,9876543210,,ravi@example.com,Ravi Traders,Meta Ads Course,monthly,15000,,2026-12-05,2026-11-20,,,active,"Pays on the 5th"',
  "Neha Gupta,9876500006,,,Neha Boutique,Meta Ads Course,one-time,,45000,2026-12-10,2026-11-25,,,lead,",
].join("\r\n");

export interface ImportPreviewRow {
  name: string;
  mobile: string;
  business: string;
  billingType: "monthly" | "one-time";
  amount: number;
  dueDate: string;
  stage: string;
  assignee: string;
}

export interface ImportState {
  error?: string;
  ok?: string;
  fieldErrors?: Record<string, string>;
  summary?: {
    total: number;
    valid: number;
    duplicates: number;
    errors: { line: number; message: string }[];
    imported?: number;
    /** first rows that are ready to import; only sent after a check */
    preview?: ImportPreviewRow[];
  };
}

export interface ImportContext {
  /** staff email (lower case) -> user id */
  staffByEmail: Map<string, string>;
  /** keys of clients that already exist, see clientKey() */
  existing: Set<string>;
  /** used when a row has no assigned_to_email */
  defaultAssignee: string;
}

export const clientKey = (mobile: string, name: string) => `${normalizeMobile(mobile) ?? mobile}|${name.trim().toLowerCase()}`;

const ALIASES: Record<string, string> = {
  name: "name", clientname: "name",
  mobile: "mobile", mobilenumber: "mobile", phone: "mobile",
  whatsapp: "whatsapp", whatsappnumber: "whatsapp",
  email: "email",
  business: "business", businessname: "business",
  service: "service", package: "service",
  billingtype: "billingType", billing: "billingType",
  monthlyamount: "monthlyAmount", monthly: "monthlyAmount",
  totalamount: "totalAmount", total: "totalAmount",
  firstduedate: "dueDate", duedate: "dueDate",
  setupdate: "setupAt", setupat: "setupAt", setupdatetime: "setupAt",
  assignedtoemail: "assignedToEmail", assignedto: "assignedToEmail", staffemail: "assignedToEmail",
  gstnumber: "gstin", gstin: "gstin", gst: "gstin",
  stage: "stage", notes: "notes",
};

/** Accepts YYYY-MM-DD, DD-MM-YYYY and DD/MM/YYYY. Returns "" when it is not a date. */
export function normalizeDate(raw: string): string {
  const v = raw.trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(v);
  if (m) return fmt(m[1], m[2], m[3]);
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(v);
  if (m) return fmt(m[3], m[2], m[1]);
  return "";
}

function fmt(y: string, mo: string, d: string): string {
  const month = Number(mo), day = Number(d), year = Number(y);
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (month < 1 || month > 12 || day < 1 || day > last) return "";
  return `${y}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function toSetupAt(raw: string, fallbackDate: string): string {
  const v = raw.trim();
  if (!v) return fallbackDate ? `${fallbackDate}T10:00` : "";
  const dt = /^(.+?)[ T](\d{1,2}):(\d{2})$/.exec(v);
  if (dt) {
    const d = normalizeDate(dt[1]);
    return d ? `${d}T${dt[2].padStart(2, "0")}:${dt[3]}` : "";
  }
  const d = normalizeDate(v);
  return d ? `${d}T10:00` : "";
}

export interface ParsedImport {
  total: number;
  valid: (NewClient & { key: string })[];
  duplicates: number;
  errors: { line: number; message: string }[];
}

export function parseClientCsv(text: string, ctx: ImportContext): ParsedImport {
  const rows = parseCsv(text);
  const result: ParsedImport = { total: 0, valid: [], duplicates: 0, errors: [] };
  if (rows.length < 2) {
    result.errors.push({ line: 1, message: "The file needs a header row and at least one client" });
    return result;
  }

  const header = rows[0].map((h) => ALIASES[h.toLowerCase().replace(/[^a-z]/g, "")] ?? "");
  for (const required of ["name", "mobile", "dueDate"]) {
    if (!header.includes(required)) {
      result.errors.push({ line: 1, message: `Missing column: ${required === "dueDate" ? "first_due_date" : required}` });
    }
  }
  if (result.errors.length) return result;

  const body = rows.slice(1);
  if (body.length > MAX_IMPORT_ROWS) {
    result.errors.push({ line: 1, message: `Import at most ${MAX_IMPORT_ROWS} clients at a time (this file has ${body.length})` });
    return result;
  }
  result.total = body.length;
  const seen = new Set<string>();

  body.forEach((cells, i) => {
    const line = i + 2;
    const rec: Record<string, string> = {};
    header.forEach((key, idx) => { if (key) rec[key] = (cells[idx] ?? "").trim(); });

    const fail = (message: string) => result.errors.push({ line, message });
    const dueDate = normalizeDate(rec.dueDate ?? "");
    if (!dueDate) return fail("first_due_date must be a date like 2026-12-05 or 05-12-2026");

    const typeRaw = (rec.billingType ?? "").toLowerCase().replace(/[^a-z]/g, "");
    const billingType = typeRaw === "monthly" ? "monthly"
      : typeRaw === "onetime" || typeRaw === "once" ? "one-time"
      : Number(rec.monthlyAmount) > 0 ? "monthly" : "one-time";

    const setupAt = toSetupAt(rec.setupAt ?? "", dueDate);
    if (!setupAt) return fail("setup_date must be a date like 2026-11-20 or 20-11-2026 (time optional, e.g. 2026-11-20 11:30)");

    const stage = (rec.stage ?? "").toLowerCase();
    if (stage && stage !== "lead" && stage !== "active") return fail("stage must be lead or active");

    let assignedTo = ctx.defaultAssignee;
    if (rec.assignedToEmail) {
      const id = ctx.staffByEmail.get(rec.assignedToEmail.toLowerCase());
      if (!id) return fail(`No active team member with email ${rec.assignedToEmail}`);
      assignedTo = id;
    }

    const parsed = clientSchema.safeParse({
      name: rec.name ?? "", mobile: rec.mobile ?? "", whatsapp: rec.whatsapp ?? "", email: rec.email ?? "",
      business: rec.business ?? "", service: rec.service ?? "", billingType,
      totalAmount: rec.totalAmount || "0", monthlyAmount: rec.monthlyAmount || "0",
      setupAt, dueDate, assignedTo: "", notes: rec.notes ?? "", gstin: rec.gstin ?? "", stage: stage || undefined,
    });
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Invalid row");

    const key = clientKey(parsed.data.mobile, parsed.data.name);
    if (ctx.existing.has(key) || seen.has(key)) { result.duplicates++; return; }
    seen.add(key);

    const { stage: parsedStage, ...data } = parsed.data;
    result.valid.push({ ...data, assignedTo, createdBy: "", status: parsedStage ?? "active", key });
  });

  return result;
}
