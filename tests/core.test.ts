import assert from "node:assert/strict";
import { test } from "node:test";
import { cycleDate, cyclesDue, expectedForMonth, nextBillingDate, pausesAfterReopen, rateFor, summarizeClient, summaryAtPayment } from "../lib/finance";
import { parseCsv } from "../lib/csv";
import { gstBreakup } from "../lib/gst";
import { CSV_TEMPLATE, clientKey, normalizeDate, parseClientCsv } from "../lib/import";
import { invoiceNumber, nextInvoiceNumber } from "../lib/invoice-number";
import { passwordFingerprint } from "../lib/fingerprint";
import { allTerms, parseLines, parseTimeline, resolveSettings, timelineToText } from "../lib/settings-core";
import { settingsSchema } from "../lib/validation";
import { canApproveReminder, canManageUser, canViewClient, manageableRoles } from "../lib/permissions";
import {
  csvCell, dateIST, daysUntil, defaultReminderMessage, displayStaffName, formatINR, formatINRCompact, monthRange, istInputToIso, isoToIstInput, normalizeMobile, todayIST, whatsappUrl,
} from "../lib/utils";
import { clientSchema, paymentSchema } from "../lib/validation";
import type { Client, Payment } from "../lib/types";

const client = (over: Partial<Client> = {}): Client => ({
  id: "CLT-1", name: "A", mobile: "9876543210", whatsapp: "", email: "", business: "", service: "",
  billingType: "one-time", monthlyAmount: 0, totalAmount: 1000, setupAt: "", dueDate: "2026-11-10", assignedTo: "U2", notes: "", status: "active",
  createdBy: "U2", createdAt: "", updatedAt: "", rateHistory: [], pauses: [], closedOn: "", gstin: "", ...over,
});
const pay = (amount: number, status: "valid" | "void" = "valid"): Payment => ({
  id: "P", clientId: "CLT-1", clientName: "A", amount, method: "UPI", upiId: "", upiName: "", paidAt: "",
  reference: "", notes: "", status, voidReason: "", voidedBy: "", idempotencyKey: "k", recordedBy: "U2", createdAt: "", editedBy: "", editedAt: "", invoiceNo: "",
});

test("outstanding = total - valid payments, never negative, void ignored", () => {
  assert.equal(summarizeClient(client(), [pay(300), pay(200, "void")], "2026-11-01").outstanding, 700);
  assert.equal(summarizeClient(client(), [pay(1500)], "2026-11-01").outstanding, 0);
  assert.equal(summarizeClient(client(), [pay(1000)], "2026-11-01").state, "Paid");
});

test("payment state: partial, unpaid, overdue", () => {
  assert.equal(summarizeClient(client(), [pay(100)], "2026-11-01").state, "Partial");
  assert.equal(summarizeClient(client(), [], "2026-11-01").state, "Unpaid");
  assert.equal(summarizeClient(client(), [pay(100)], "2026-11-11").state, "Overdue");
});

test("mobile normalisation and WhatsApp URL", () => {
  assert.equal(normalizeMobile("+91 98765-43210"), "9876543210");
  assert.equal(normalizeMobile("12345"), null);
  assert.equal(normalizeMobile("5876543210"), null);
  const url = whatsappUrl("9876543210", "Hi & bye");
  assert.equal(url, "https://wa.me/919876543210?text=Hi%20%26%20bye");
  assert.equal(whatsappUrl("bad", "x"), null);
});

test("IST datetime round trip and today", () => {
  const iso = istInputToIso("2026-11-04T10:30");
  assert.equal(iso, "2026-11-04T10:30:00+05:30");
  assert.equal(isoToIstInput(iso), "2026-11-04T10:30");
  assert.equal(todayIST(Date.parse("2026-11-03T20:00:00Z")), "2026-11-04");
});

test("reminder message mentions amount and business", () => {
  const m = defaultReminderMessage({ clientName: "Ravi", outstanding: 5000, dueDate: "2026-11-10", business: "Digital Ads Expert" });
  assert.match(m, /Hello Ravi/);
  assert.match(m, /5,000/);
  assert.doesNotMatch(m, /UPI/);
  assert.match(defaultReminderMessage({ clientName: "Ravi", outstanding: 1, dueDate: "2026-11-10", business: "B", upiId: "b@upi" }), /pay by UPI to: b@upi/);
});

test("csv cells are protected against formula injection", () => {
  assert.equal(csvCell("=SUM(A1)"), "'=SUM(A1)");
  assert.equal(csvCell('a,"b"'), '"a,""b"""');
});

test("permissions", () => {
  const owner = { id: "O", role: "owner" as const };
  const admin = { id: "A", role: "admin" as const };
  const staff = { id: "S", role: "staff" as const };
  assert.equal(canViewClient(staff, { assignedTo: "X", createdBy: "Y" }), false);
  assert.equal(canViewClient(staff, { assignedTo: "S", createdBy: "Y" }), true);
  assert.equal(canViewClient(admin, { assignedTo: "X", createdBy: "Y" }), true);
  assert.equal(canManageUser(admin, owner), false);
  assert.equal(canManageUser(admin, { id: "B", role: "admin" }), false);
  assert.equal(canManageUser(owner, admin), true);
  assert.equal(canManageUser(staff, { id: "T", role: "staff" }), false);
  assert.equal(canManageUser(owner, owner), false);
  assert.deepEqual(manageableRoles(staff), []);
  assert.equal(canApproveReminder(staff, "Z"), false);
  assert.equal(canApproveReminder(admin, "A"), false);
  assert.equal(canApproveReminder(admin, "S"), true);
  assert.equal(canApproveReminder(owner, "O"), true);
});

test("validation rejects bad input", () => {
  const base = { name: "A", mobile: "9876543210", whatsapp: "", email: "", business: "", service: "",
    billingType: "one-time", monthlyAmount: "", totalAmount: "5000", setupAt: "2026-11-04T10:30", dueDate: "2026-11-10", assignedTo: "", notes: "" };
  assert.equal(clientSchema.safeParse(base).success, true);
  assert.equal(clientSchema.safeParse({ ...base, mobile: "123" }).success, false);
  assert.equal(clientSchema.safeParse({ ...base, totalAmount: "-5" }).success, false);
  const payBase = { clientId: "CLT-1", amount: "500", method: "UPI", upiId: "a@okaxis", upiName: "Ravi",
    paidAt: "2026-11-04T10:30", reference: "", notes: "", token: "t" };
  assert.equal(paymentSchema.safeParse(payBase).success, true);
  assert.equal(paymentSchema.safeParse({ ...payBase, amount: "0" }).success, false);
  assert.equal(paymentSchema.safeParse({ ...payBase, upiName: "" }).success, false);
  assert.equal(paymentSchema.safeParse({ ...payBase, method: "Bitcoin" }).success, false);
});

const monthly = (over: Partial<Client> = {}): Client =>
  ({ ...client({ billingType: "monthly", monthlyAmount: 1000, totalAmount: 0, dueDate: "2026-08-05" }), ...over });

test("monthly cycles repeat on the same day, clamped to month end", () => {
  assert.equal(cycleDate("2026-08-05", 1), "2026-09-05");
  assert.equal(cycleDate("2026-12-05", 1), "2027-01-05");
  assert.equal(cycleDate("2026-01-31", 1), "2026-02-28");
  assert.equal(cycleDate("2026-01-31", 2), "2026-03-31");
  assert.equal(cyclesDue("2026-08-05", "2026-08-04"), 0);
  assert.equal(cyclesDue("2026-08-05", "2026-08-05"), 1);
  assert.equal(cyclesDue("2026-08-05", "2026-11-04"), 3);
  assert.equal(cyclesDue("2026-08-05", "2026-11-05"), 4);
});

test("monthly client: billed to date, oldest month paid first, next due date moves", () => {
  const c = monthly();
  // On 4 Nov 2026 cycles Aug, Sep, Oct are due = 3000
  const none = summarizeClient(c, [], "2026-11-04");
  assert.equal(none.total, 3000);
  assert.equal(none.outstanding, 3000);
  assert.equal(none.state, "Overdue");
  assert.equal(none.nextDue, "2026-08-05");
  const two = summarizeClient(c, [pay(2000)], "2026-11-04");
  assert.equal(two.outstanding, 1000);
  assert.equal(two.nextDue, "2026-10-05");
  const all = summarizeClient(c, [pay(3000)], "2026-11-04");
  assert.equal(all.outstanding, 0);
  assert.equal(all.state, "Paid");
  assert.equal(all.nextDue, "2026-11-05");
  assert.equal(all.nextAmount, 1000);
  assert.equal(all.maxPayable, 1000); // may prepay one month
  assert.equal(summarizeClient(c, [pay(3000), pay(500, "void")], "2026-11-04").outstanding, 0);
});

test("monthly client before first due date is not overdue", () => {
  const s = summarizeClient(monthly({ dueDate: "2026-12-05" }), [], "2026-11-04");
  assert.equal(s.outstanding, 0);
  assert.equal(s.state, "Unpaid");
  assert.equal(s.nextDue, "2026-12-05");
});

test("expected billing per month", () => {
  assert.equal(expectedForMonth(monthly(), "2026-07"), 0);
  assert.equal(expectedForMonth(monthly(), "2026-08"), 1000);
  assert.equal(expectedForMonth(monthly(), "2026-11"), 1000);
  assert.equal(expectedForMonth(client({ dueDate: "2026-11-10" }), "2026-11"), 1000);
  assert.equal(expectedForMonth(client({ dueDate: "2026-11-10" }), "2026-12"), 0);
});

test("monthly validation requires the monthly amount", () => {
  const base = { name: "A", mobile: "9876543210", whatsapp: "", email: "", business: "", service: "",
    billingType: "monthly", totalAmount: "", monthlyAmount: "1500", setupAt: "2026-11-04T10:30",
    dueDate: "2026-11-10", assignedTo: "", notes: "" };
  const ok = clientSchema.safeParse(base);
  assert.equal(ok.success, true);
  if (ok.success) assert.equal(ok.data.monthlyAmount, 1500);
  assert.equal(clientSchema.safeParse({ ...base, monthlyAmount: "" }).success, false);
});

test("rupee formatting hides .00 and has a compact form", () => {
  assert.equal(formatINR(15000).replace(/\s/g, ""), "₹15,000");
  assert.equal(formatINR(1234.5).replace(/\s/g, ""), "₹1,234.50");
  assert.equal(formatINRCompact(325000), "₹3.25 L");
  assert.equal(formatINRCompact(45000), "₹45K");
  assert.equal(formatINRCompact(12000000), "₹1.2 Cr");
});

test("date helpers for due badges and report ranges", () => {
  assert.equal(daysUntil("2026-11-07", "2026-11-04"), 3);
  assert.equal(daysUntil("2026-11-04", "2026-11-04"), 0);
  assert.equal(daysUntil("2026-10-30", "2026-11-04"), -5);
  assert.deepEqual(monthRange("2026-02"), { from: "2026-02-01", to: "2026-02-28" });
  assert.deepEqual(monthRange("2028-02"), { from: "2028-02-01", to: "2028-02-29" });
  assert.equal(dateIST("2026-11-04T23:30:00+05:30"), "2026-11-04");
  assert.equal(dateIST("2026-11-04T00:10:00+05:30"), "2026-11-04");
});

test("partial payment before the first due date still shows the balance of that month", () => {
  const c = monthly({ dueDate: "2026-11-11", monthlyAmount: 10000 });
  const s = summarizeClient(c, [pay(2000)], "2026-11-04");
  assert.equal(s.total, 10000);
  assert.equal(s.outstanding, 8000);
  assert.equal(s.state, "Partial");
  assert.equal(s.nextDue, "2026-11-11");
  assert.equal(s.nextAmount, 8000);
  assert.equal(s.maxPayable, 8000);
  const full = summarizeClient(c, [pay(10000)], "2026-11-04");
  assert.equal(full.outstanding, 0);
  assert.equal(full.state, "Paid");
  assert.equal(full.nextDue, "2026-12-11");
});

test("rate change applies only from its date; paid months keep the old price", () => {
  const c = monthly({ dueDate: "2026-08-05", monthlyAmount: 1500, rateHistory: [{ from: "2026-08-05", amount: 1000 }, { from: "2026-11-05", amount: 1500 }] });
  assert.equal(rateFor(c, "2026-10-05"), 1000);
  assert.equal(rateFor(c, "2026-11-05"), 1500);
  // Aug, Sep, Oct at 1000 = 3000 billed on 4 Nov. Nov (1500) is not due yet.
  const s = summarizeClient(c, [pay(3000)], "2026-11-04");
  assert.equal(s.total, 3000);
  assert.equal(s.outstanding, 0);
  assert.equal(s.nextDue, "2026-11-05");
  assert.equal(s.nextAmount, 1500);
  // On 5 Nov the new month costs 1500
  const later = summarizeClient(c, [pay(3000)], "2026-11-05");
  assert.equal(later.outstanding, 1500);
  assert.equal(expectedForMonth(c, "2026-10"), 1000);
  assert.equal(expectedForMonth(c, "2026-11"), 1500);
});

test("paused months are not billed and billing resumes after the pause", () => {
  const c = monthly({ dueDate: "2026-08-05", status: "active", pauses: [{ from: "2026-09-01", to: "2026-11-01" }] });
  // Aug billed, Sep and Oct paused, Nov due on 5 Nov
  const s = summarizeClient(c, [pay(1000)], "2026-11-04");
  assert.equal(s.total, 1000);
  assert.equal(s.outstanding, 0);
  assert.equal(s.nextDue, "2026-11-05");
  assert.equal(expectedForMonth(c, "2026-09"), 0);
  assert.equal(expectedForMonth(c, "2026-11"), 1000);
  // While still paused (open pause) nothing new falls due, but earlier dues stay
  const open = monthly({ dueDate: "2026-08-05", status: "paused", pauses: [{ from: "2026-09-01", to: "" }] });
  const o = summarizeClient(open, [], "2026-11-04");
  assert.equal(o.outstanding, 1000);
  assert.equal(o.state, "Overdue");
  assert.equal(o.nextDue, "2026-08-05");
  const paid = summarizeClient(open, [pay(1000)], "2026-11-04");
  assert.equal(paid.nextDue, "");
  assert.equal(paid.nextAmount, 0);
});

test("closed clients are not billed after their closing date; leads are not billed", () => {
  const closed = monthly({ dueDate: "2026-08-05", status: "closed", closedOn: "2026-09-30" });
  const s = summarizeClient(closed, [], "2026-11-04");
  assert.equal(s.total, 2000); // Aug and Sep only
  assert.equal(s.outstanding, 2000);
  const done = summarizeClient(closed, [pay(2000)], "2026-11-04");
  assert.equal(done.outstanding, 0);
  assert.equal(done.nextDue, "");
  const lead = summarizeClient(monthly({ status: "lead" }), [], "2026-11-04");
  assert.equal(lead.outstanding, 0);
  assert.equal(lead.total, 0);
  assert.equal(expectedForMonth(monthly({ status: "lead" }), "2026-11"), 0);
});

test("CSV parser handles quotes, commas, CRLF and BOM", () => {
  const text = ["﻿name,notes", '"Rao, Ravi","He said ""hi"""', "Neha,ok", ""].join("\r\n");
  assert.deepEqual(parseCsv(text), [["name", "notes"], ["Rao, Ravi", 'He said "hi"'], ["Neha", "ok"]]);
  assert.deepEqual(parseCsv(["a;b", "1;2"].join("\n")), [["a", "b"], ["1", "2"]]);
});

test("client import: valid rows, duplicates and row errors", () => {
  assert.equal(normalizeDate("05-12-2026"), "2026-12-05");
  assert.equal(normalizeDate("2026-02-30"), "");
  const ctx = { staffByEmail: new Map([["staff@x.com", "U9"]]), existing: new Set([clientKey("9876500006", "Neha Gupta")]), defaultAssignee: "OWNER" };
  const ok = parseClientCsv(CSV_TEMPLATE, ctx);
  assert.equal(ok.total, 2);
  assert.equal(ok.valid.length, 1); // Neha already exists
  assert.equal(ok.duplicates, 1);
  assert.equal(ok.valid[0].billingType, "monthly");
  assert.equal(ok.valid[0].monthlyAmount, 15000);
  assert.equal(ok.valid[0].assignedTo, "OWNER");
  assert.equal(ok.valid[0].setupAt, "2026-11-20T10:00:00+05:30");
  const csv = [
    "name,mobile,first_due_date,monthly_amount,assigned_to_email,gst_number",
    "Good One,9876543211,05-12-2026,5000,staff@x.com,",
    "Bad Mobile,123,2026-12-05,5000,,",
    "Bad Date,9876543212,soon,5000,,",
    "Unknown Staff,9876543213,2026-12-05,5000,nobody@x.com,",
    "Bad GST,9876543214,2026-12-05,5000,,12345",
    "Good One,9876543211,2026-12-05,5000,,",
  ].join("\n");
  const r = parseClientCsv(csv, ctx);
  assert.equal(r.valid.length, 1);
  assert.equal(r.valid[0].assignedTo, "U9");
  assert.equal(r.valid[0].dueDate, "2026-12-05");
  assert.equal(r.duplicates, 1);
  assert.deepEqual(r.errors.map((e) => e.line), [3, 4, 5, 6]);
  const missing = parseClientCsv("name,mobile\nA,9876543210", ctx);
  assert.match(missing.errors[0].message, /first_due_date/);
});

test("GST split: CGST + SGST in the same state, IGST across states, none when off", () => {
  const same = gstBreakup(11800, 18, "27AABCD1234E1Z5", "27AAACX1234F1Z5")!;
  assert.equal(same.taxable, 10000);
  assert.deepEqual(same.lines.map((l) => [l.label, l.amount]), [["CGST @ 9%", 900], ["SGST @ 9%", 900]]);
  const inter = gstBreakup(11800, 18, "27AABCD1234E1Z5", "07AABCU9603R1ZM")!;
  assert.deepEqual(inter.lines.map((l) => [l.label, l.amount]), [["IGST @ 18%", 1800]]);
  assert.equal(gstBreakup(1000, 0, "", ""), null);
});

test("invoice numbers are sequential per year and stable", () => {
  const p = (id: string, paidAt: string, createdAt: string) => ({ id, paidAt, createdAt });
  const all = [p("B", "2026-03-01T10:00:00+05:30", "2026-03-01T05:00:00Z"), p("A", "2026-01-10T10:00:00+05:30", "2026-01-10T05:00:00Z"), p("C", "2025-12-31T10:00:00+05:30", "2025-12-31T05:00:00Z")];
  assert.equal(invoiceNumber(all[1], all, "DAE"), "DAE-2026-0001");
  assert.equal(invoiceNumber(all[0], all, "DAE"), "DAE-2026-0002");
  assert.equal(invoiceNumber(all[2], all, "DAE"), "DAE-2025-0001");
});

test("a stored invoice number never changes, and the next one follows the highest issued", () => {
  const stored = { id: "A", paidAt: "2026-01-10T10:00:00+05:30", createdAt: "2026-01-10T05:00:00Z", invoiceNo: "DAE-2026-0007" };
  const other = { id: "B", paidAt: "2026-02-10T10:00:00+05:30", createdAt: "2026-02-10T05:00:00Z", invoiceNo: "DAE-2026-0003" };
  // Even if other payments disappear, the stored number is returned as it is.
  assert.equal(invoiceNumber(stored, [], "XXX"), "DAE-2026-0007");
  assert.equal(nextInvoiceNumber("2026-03-01T10:00:00+05:30", [stored, other], "DAE"), "DAE-2026-0008");
  assert.equal(nextInvoiceNumber("2027-01-02T10:00:00+05:30", [stored, other], "DAE"), "DAE-2027-0001");
  // Old rows without a stored number count with their derived number.
  const legacy = { id: "L", paidAt: "2026-01-05T10:00:00+05:30", createdAt: "2026-01-05T05:00:00Z", invoiceNo: "" };
  assert.equal(nextInvoiceNumber("2026-03-01T10:00:00+05:30", [legacy], "DAE"), "DAE-2026-0002");
});

test("password fingerprint changes with the password hash", () => {
  assert.equal(passwordFingerprint("hash-a"), passwordFingerprint("hash-a"));
  assert.notEqual(passwordFingerprint("hash-a"), passwordFingerprint("hash-b"));
});

test("settings fall back to env and defaults, and saved values win", () => {
  const env = { BUSINESS_NAME: "Env Name", BUSINESS_PHONE: "111", GST_RATE: "18", INVOICE_PREFIX: "ENV" };
  const base = resolveSettings({}, env);
  assert.equal(base.businessName, "Env Name");
  assert.equal(base.gstRate, 18);
  assert.equal(base.invoicePrefix, "ENV");
  assert.equal(base.refundPolicy, "All payments are non-refundable.");
  assert.ok(base.timeline.length >= 3 && base.afterPayment.length >= 1 && base.terms.length >= 1);
  assert.equal(allTerms(base)[0], "Refund policy: All payments are non-refundable.");

  const saved = resolveSettings({ businessName: "My Agency", businessPhone: "", gstRate: "", refundPolicy: "No refunds after 7 days.", terms: "One\nTwo" }, env);
  assert.equal(saved.businessName, "My Agency");
  assert.equal(saved.businessPhone, "", "a cleared optional field overrides the env value");
  assert.equal(saved.gstRate, 0, "GST cleared in the app switches GST off");
  assert.deepEqual(saved.terms, ["One", "Two"]);
  assert.equal(allTerms(saved)[0], "Refund policy: No refunds after 7 days.");
  // empty wording means "use the built-in default"
  assert.equal(resolveSettings({ terms: "", timeline: "" }, env).terms.length > 1, true);
});

test("timeline text round trip and validation", () => {
  const rows = parseTimeline("Day 1 | Start\n\nDay 2 to 3 | Plan | with a pipe");
  assert.deepEqual(rows, [{ when: "Day 1", work: "Start" }, { when: "Day 2 to 3", work: "Plan | with a pipe" }]);
  assert.equal(parseTimeline(timelineToText(rows)).length, 2);
  assert.deepEqual(parseLines(" a \n\n b "), ["a", "b"]);
  const ok = { businessName: "X", businessPhone: "", businessUpiId: "", businessGstin: "", gstRate: "18", invoicePrefix: "DAE",
    refundPolicy: "No refunds.", timeline: "Day 1 | Start", afterPayment: "", terms: "" };
  assert.equal(settingsSchema.safeParse(ok).success, true);
  assert.equal(settingsSchema.safeParse({ ...ok, timeline: "Day 1 Start" }).success, false);
  assert.equal(settingsSchema.safeParse({ ...ok, businessUpiId: "not-upi" }).success, false);
  assert.equal(settingsSchema.safeParse({ ...ok, invoicePrefix: "bad prefix!" }).success, false);
  assert.equal(settingsSchema.safeParse({ ...ok, gstRate: "70" }).success, false);
});

test("the owner shows as the business team on invoices; staff keep their own name", () => {
  assert.equal(displayStaffName({ name: "Kapil Kumar", role: "owner" }, "Digital Ads Expert"), "Digital Ads Expert Team");
  assert.equal(displayStaffName({ name: "Rohit Singh", role: "staff" }, "Digital Ads Expert"), "Rohit Singh");
  assert.equal(displayStaffName({ name: "Anita Verma", role: "admin" }, "Digital Ads Expert"), "Anita Verma");
  assert.equal(displayStaffName(undefined, "Digital Ads Expert"), "-");
});

const plan = (over: Partial<Client> = {}) => client({
  billingType: "monthly", totalAmount: 0, monthlyAmount: 10000, dueDate: "2026-08-15", rateHistory: [{ from: "2026-08-15", amount: 10000 }], ...over,
});

test("reopening a closed client does not bill the months while it was closed", () => {
  const closed = plan({ status: "closed", closedOn: "2026-08-31" });
  const reopened = { ...closed, status: "active" as const, closedOn: "", pauses: pausesAfterReopen(closed, "2026-12-22") };
  const s = summarizeClient(reopened, [pay(10000)], "2026-12-22");
  assert.deepEqual([s.outstanding, s.state, s.nextDue], [0, "Paid", "2027-01-15"]);
  // Dues from before the client was closed stay.
  assert.equal(summarizeClient(reopened, [pay(4000)], "2026-12-22").outstanding, 6000);
  // A month due on the closing day was billed before and still is; one due on the reopening day is billed too.
  const edge = plan({ closedOn: "2026-09-15" });
  assert.equal(summarizeClient({ ...edge, closedOn: "", pauses: pausesAfterReopen(edge, "2026-12-15") }, [], "2026-12-15").outstanding, 30000);
  // Reopened on the closing day, or before a future closing date: no gap to skip.
  assert.deepEqual(pausesAfterReopen(plan({ closedOn: "2026-12-22" }), "2026-12-22"), []);
  assert.deepEqual(pausesAfterReopen(plan({ closedOn: "2027-01-10" }), "2026-12-22"), []);
  // Earlier pauses are kept.
  const paused = plan({ closedOn: "2026-10-31", pauses: [{ from: "2026-09-01", to: "2026-10-01" }] });
  assert.deepEqual(pausesAfterReopen(paused, "2026-12-22"), [{ from: "2026-09-01", to: "2026-10-01" }, { from: "2026-11-01", to: "2026-12-22" }]);
});

test("next billing date for a lead is never in the past", () => {
  assert.equal(nextBillingDate("2026-09-10", "2026-12-22"), "2027-01-10");
  assert.equal(nextBillingDate("2026-09-22", "2026-12-22"), "2026-12-22");
  assert.equal(nextBillingDate("2026-08-31", "2027-02-01"), "2027-02-28");
  assert.equal(nextBillingDate("2027-03-05", "2026-12-22"), "2027-03-05");
});

test("a receipt shows the balance right after that payment", () => {
  const c = plan({ dueDate: "2026-11-30", rateHistory: [{ from: "2026-11-30", amount: 10000 }] });
  const at = (id: string, amount: number, paidAt: string, createdAt: string) => ({ ...pay(amount), id, paidAt, createdAt });
  const first = at("P1", 3000, "2026-11-20T17:43:00+05:30", "2026-11-21T18:50:07Z");
  const second = at("P2", 5000, "2026-12-07T16:04:00+05:30", "2026-12-07T11:21:32Z");
  assert.equal(summaryAtPayment(c, [first, second], first).outstanding, 7000);
  assert.equal(summaryAtPayment(c, [first, second], second).outstanding, 2000);
  // Two payments in the same minute: the one saved first does not include the other.
  const twin = at("P3", 1000, first.paidAt, "2026-11-21T18:55:00Z");
  assert.equal(summaryAtPayment(c, [first, twin], first).outstanding, 7000);
  assert.equal(summaryAtPayment(c, [first, twin], twin).outstanding, 6000);
});

test("a one-time client needs a total amount", () => {
  const base = { name: "A", mobile: "9876543210", whatsapp: "", email: "", business: "", service: "", billingType: "one-time", monthlyAmount: "", setupAt: "2026-12-01T10:00", dueDate: "2026-12-05", assignedTo: "", notes: "" };
  const bad = clientSchema.safeParse({ ...base, totalAmount: "" });
  assert.equal(bad.success, false);
  assert.equal(bad.error?.issues[0].path[0], "totalAmount");
  assert.equal(clientSchema.safeParse({ ...base, totalAmount: "5000" }).success, true);
});
