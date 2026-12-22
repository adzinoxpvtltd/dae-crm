import "server-only";
import { randomUUID } from "node:crypto";
import { appendRow, appendRows, deleteRows, readTab, readTabFresh, updateCells, updateRow, type Row, type StoredRow } from "./sheets";
import { invoiceNumber, nextInvoiceNumber, parseInvoiceNo } from "./invoice-number";
import { normalizeDate } from "./import";
import { resolveSettings } from "./settings-core";
import { after } from "next/server";
import { parsePauses, parseRateHistory } from "./finance";
import { clearUserCache } from "./user-cache";
import { UserError } from "./errors";
import type { TabName } from "./schema";
import type {
  AuditEntry, Client, ClientStatus, Note, Payment, PaymentMethod, Reminder, ReminderStatus, Role, User, UserRecord, UserStatus,
} from "./types";

/**
 * Data access layer. The rest of the app only uses these typed functions, so
 * replacing Google Sheets with PostgreSQL/Supabase means rewriting this file only.
 */

export const newId = (prefix: string) => `${prefix}-${randomUUID().slice(0, 8).toUpperCase()}`;
export const nowIso = () => new Date().toISOString();

/** Money typed by hand into the sheet ("15,000", "₹15000") must not silently turn into zero. */
export const num = (v: string) => {
  const n = Number(String(v ?? "").replace(/₹|Rs\.?|[,\s]/gi, ""));
  return Number.isFinite(n) ? n : 0;
};

async function findById(tab: TabName, id: string): Promise<StoredRow | undefined> {
  return (await readTab(tab)).find((r) => r.data.id === id);
}

async function patchById(tab: TabName, id: string, patch: Row): Promise<boolean> {
  return withLock("rows", async () => {
  // Fresh read: the row number must be exact. Only the cells that really change are written, so a
  // concurrent edit of another field of the same record is not overwritten with an old copy.
  const found = (await readTabFresh(tab)).find((r) => r.data.id === id);
  if (!found) return false;
  const changes: Row = {};
  for (const [k, v] of Object.entries(patch)) if (found.data[k] !== v) changes[k] = v;
  await updateCells(tab, found.row, changes);
  return true;
  });
}

/** Runs tasks one after another per key, so check-then-write sequences on this server cannot interleave. */
const locks = new Map<string, Promise<unknown>>();
export async function withLock<T>(key: string, task: () => Promise<T>): Promise<T> {
  const prev = locks.get(key) ?? Promise.resolve();
  const run = prev.catch(() => undefined).then(task);
  locks.set(key, run);
  try {
    return await run;
  } finally {
    if (locks.get(key) === run) locks.delete(key);
  }
}

// ---------- Users ----------

const toUserRecord = (r: Row): UserRecord => ({
  id: r.id,
  name: r.name,
  email: r.email,
  role: r.role as Role,
  status: r.status as UserStatus,
  passwordHash: r.passwordHash,
  failedLogins: num(r.failedLogins),
  lockedUntil: r.lockedUntil,
  createdAt: r.createdAt,
  updatedAt: r.updatedAt,
});

/** Strips secrets. Use this before passing a user anywhere near the UI. */
export const toUser = (r: UserRecord): User => ({
  id: r.id,
  name: r.name,
  email: r.email,
  role: r.role,
  status: r.status,
  createdAt: r.createdAt,
  updatedAt: r.updatedAt,
});

export async function listUserRecords(): Promise<UserRecord[]> {
  return (await readTab("Users")).map((r) => toUserRecord(r.data));
}

export async function listUsers(): Promise<User[]> {
  return (await listUserRecords()).map(toUser);
}

/** Always asks Google. Used where a stale copy would be unsafe (login attempt counting, uniqueness). */
export async function listUserRecordsFresh(): Promise<UserRecord[]> {
  return (await readTabFresh("Users")).map((r) => toUserRecord(r.data));
}

export async function createUser(input: {
  name: string; email: string; role: Role; passwordHash: string;
}): Promise<UserRecord> {
  input = { ...input, email: input.email.trim().toLowerCase() };
  const existing = (await listUserRecordsFresh()).find((u) => u.email.toLowerCase() === input.email);
  if (existing) throw new UserError("A user with this email already exists");
  const now = nowIso();
  const rec: UserRecord = {
    id: newId("USR"), name: input.name, email: input.email, role: input.role, status: "active",
    passwordHash: input.passwordHash, failedLogins: 0, lockedUntil: "", createdAt: now, updatedAt: now,
  };
  await appendRow("Users", { ...rec, failedLogins: "0" });
  clearUserCache();
  return rec;
}

export async function updateUser(id: string, patch: Partial<UserRecord>): Promise<void> {
  const row: Row = { updatedAt: nowIso() };
  for (const [k, v] of Object.entries(patch)) {
    if (v !== undefined) row[k] = String(v ?? "");
  }
  try {
    if (!(await patchById("Users", id, row))) throw new UserError("User not found");
  } finally {
    clearUserCache(); // after the write, so a request in between cannot cache the old role or status
  }
}

// ---------- Clients ----------

const CLIENT_STATUSES: ClientStatus[] = ["lead", "active", "paused", "closed", "archived"];

const toClient = (r: Row): Client => ({
  id: r.id, name: r.name, mobile: r.mobile, whatsapp: r.whatsapp, email: r.email,
  business: r.business, service: r.service, totalAmount: num(r.totalAmount),
  billingType: r.billingType === "monthly" ? "monthly" : "one-time", monthlyAmount: num(r.monthlyAmount),
  setupAt: r.setupAt,
  // Only a real date drives billing. A hand-typed "12-05-2026" is read as DD-MM-YYYY, never as year 12.
  dueDate: normalizeDate(r.dueDate ?? ""), assignedTo: r.assignedTo, notes: r.notes,
  status: CLIENT_STATUSES.includes(r.status as ClientStatus) ? (r.status as ClientStatus) : "active",
  createdBy: r.createdBy, createdAt: r.createdAt, updatedAt: r.updatedAt,
  rateHistory: parseRateHistory(r.rateHistory), pauses: parsePauses(r.pauses),
  closedOn: r.closedOn, gstin: r.gstin,
});

/** Arrays are stored as JSON text in the sheet. */
function clientRow(c: Partial<Client>): Row {
  const row: Row = {};
  for (const [k, v] of Object.entries(c)) {
    row[k] = k === "rateHistory" || k === "pauses" ? JSON.stringify(v ?? []) : String(v ?? "");
  }
  return row;
}

export async function listClients(): Promise<Client[]> {
  return (await readTab("Clients")).map((r) => toClient(r.data));
}

export async function getClient(id: string): Promise<Client | undefined> {
  const r = await findById("Clients", id);
  return r ? toClient(r.data) : undefined;
}

export type NewClient = Omit<Client, "id" | "status" | "createdAt" | "updatedAt" | "rateHistory" | "pauses" | "closedOn"> & {
  status?: ClientStatus;
};

export function buildClient(input: NewClient): Client {
  const now = nowIso();
  return {
    ...input,
    id: newId("CLT"),
    status: input.status ?? "active",
    createdAt: now,
    updatedAt: now,
    rateHistory: input.billingType === "monthly" ? [{ from: input.dueDate, amount: input.monthlyAmount }] : [],
    pauses: [],
    closedOn: "",
  };
}

export async function createClient(input: NewClient): Promise<Client> {
  const c = buildClient(input);
  await appendRow("Clients", clientRow(c));
  return c;
}

/** Creates many clients with a single write (bulk import). */
export async function createClients(inputs: NewClient[]): Promise<Client[]> {
  const clients = inputs.map(buildClient);
  await appendRows("Clients", clients.map(clientRow));
  return clients;
}

export async function updateClient(id: string, patch: Partial<Client>): Promise<void> {
  const row: Row = { ...clientRow(patch), updatedAt: nowIso() };
  if (!(await patchById("Clients", id, row))) throw new UserError("Client not found");
}

// ---------- Notes, follow-ups and links ----------

const toNote = (r: Row): Note => ({
  id: r.id, clientId: r.clientId, kind: r.kind === "link" ? "link" : "note", text: r.text, url: r.url,
  followUpOn: r.followUpOn, done: r.done === "1", createdBy: r.createdBy, createdAt: r.createdAt,
});

/** A deleted note keeps its row in the sheet but is marked "x" and never shown. */
export async function listNotes(): Promise<Note[]> {
  return (await readTab("Notes")).filter((r) => r.data.done !== "x").map((r) => toNote(r.data));
}

export async function createNote(input: Pick<Note, "clientId" | "kind" | "text" | "url" | "followUpOn" | "createdBy">): Promise<Note> {
  const n: Note = { ...input, id: newId("NOTE"), done: false, createdAt: nowIso() };
  await appendRow("Notes", { ...n, done: "" });
  return n;
}

export async function getNote(id: string): Promise<Note | undefined> {
  const r = await findById("Notes", id);
  return r && r.data.done !== "x" ? toNote(r.data) : undefined;
}

export async function updateNote(id: string, patch: Partial<Pick<Note, "text" | "url" | "followUpOn">>): Promise<void> {
  const row: Row = {};
  for (const [k, v] of Object.entries(patch)) row[k] = String(v ?? "");
  if (!(await patchById("Notes", id, row))) throw new UserError("Note not found");
}

export async function deleteNote(id: string): Promise<void> {
  if (!(await patchById("Notes", id, { done: "x" }))) throw new UserError("Note not found");
}

export async function setNoteDone(id: string, done: boolean): Promise<void> {
  if (!(await patchById("Notes", id, { done: done ? "1" : "" }))) throw new UserError("Note not found");
}

// ---------- Payments ----------

const toPayment = (r: Row): Payment => ({
  id: r.id, clientId: r.clientId, clientName: r.clientName, amount: num(r.amount),
  method: r.method as PaymentMethod, upiId: r.upiId, upiName: r.upiName, paidAt: r.paidAt,
  reference: r.reference, notes: r.notes, status: r.status === "void" ? "void" : "valid",
  voidReason: r.voidReason, voidedBy: r.voidedBy, idempotencyKey: r.idempotencyKey,
  recordedBy: r.recordedBy, createdAt: r.createdAt, editedBy: r.editedBy, editedAt: r.editedAt,
  invoiceNo: r.invoiceNo,
});

export async function listPayments(): Promise<Payment[]> {
  return (await readTab("Payments")).map((r) => toPayment(r.data));
}

export async function getPayment(id: string): Promise<Payment | undefined> {
  const r = await findById("Payments", id);
  return r ? toPayment(r.data) : undefined;
}

/** Returns a message when the payment must not be recorded, given the client's other payments. */
export type PaymentGuard = (clientPayments: Payment[]) => string | null;

async function invoicePrefix(): Promise<string> {
  return resolveSettings(await listSettings()).invoicePrefix;
}

/**
 * Appends a payment.
 * - A repeated idempotencyKey for the same client returns the original payment instead of creating a second one.
 * - `guard` (for example the "not more than the client owes" rule) is checked against a fresh read just before
 *   the write, and again after it against the payments that were saved earlier, so two staff members saving
 *   the last balance at the same moment cannot both succeed. The loser is voided and gets an error.
 * - The invoice number is issued here once and stored. If two servers issue the same number, the later row is renumbered.
 */
export async function createPayment(
  input: Omit<Payment, "id" | "status" | "voidReason" | "voidedBy" | "createdAt" | "editedBy" | "editedAt" | "invoiceNo">,
  guard?: PaymentGuard,
): Promise<{ payment: Payment; duplicate: boolean }> {
  return withLock("payments", async () => {
    const before = await readTabFresh("Payments");
    const all = before.map((r) => toPayment(r.data));
    const dup = all.find((p) => p.idempotencyKey === input.idempotencyKey && p.clientId === input.clientId);
    if (dup) return { payment: dup, duplicate: true };
    const problem = guard?.(all.filter((p) => p.clientId === input.clientId));
    if (problem) throw new UserError(problem);

    const prefix = await invoicePrefix();
    const p: Payment = {
      ...input, id: newId("PAY"), status: "valid", voidReason: "", voidedBy: "", createdAt: nowIso(),
      editedBy: "", editedAt: "", invoiceNo: nextInvoiceNumber(input.paidAt, all, prefix),
    };
    await appendRow("Payments", { ...p, amount: String(p.amount) });

    // Another server may have written at the same moment. Check what really ended up in the sheet.
    const after = await readTabFresh("Payments");
    const mine = after.find((r) => r.data.id === p.id);
    if (!mine) return { payment: p, duplicate: false };
    const earlier = after.filter((r) => r.row < mine.row);

    const original = earlier.find((r) => r.data.idempotencyKey === p.idempotencyKey && r.data.clientId === p.clientId);
    if (original) {
      await updateCells("Payments", mine.row, { status: "void", voidReason: "Duplicate submit", voidedBy: "system" });
      return { payment: toPayment(original.data), duplicate: true };
    }
    const lateProblem = guard?.(earlier.map((r) => toPayment(r.data)).filter((x) => x.clientId === p.clientId));
    if (lateProblem) {
      await updateCells("Payments", mine.row, { status: "void", voidReason: "Rejected: balance changed while saving", voidedBy: "system" });
      throw new UserError(lateProblem);
    }
    if (earlier.some((r) => r.data.invoiceNo === p.invoiceNo)) {
      const others = after.filter((r) => r.row !== mine.row).map((r) => toPayment(r.data));
      p.invoiceNo = nextInvoiceNumber(p.paidAt, others, prefix);
      await updateCells("Payments", mine.row, { invoiceNo: p.invoiceNo });
    }
    return { payment: p, duplicate: false };
  });
}

/**
 * Stores an invoice number on every payment that has none yet (rows from before numbers were stored),
 * keeping the number each one already shows. Safe to run again. Returns how many rows were filled in.
 */
export async function backfillInvoiceNumbers(): Promise<number> {
  const rows = await readTabFresh("Payments");
  const all = rows.map((r) => toPayment(r.data));
  const prefix = await invoicePrefix();
  let filled = 0;
  for (const r of rows) {
    if (r.data.invoiceNo) continue;
    await updateCells("Payments", r.row, { invoiceNo: invoiceNumber(toPayment(r.data), all, prefix) });
    filled++;
  }
  return filled;
}

/** Edits a payment. The caller records the before/after values in the audit log. */
export async function updatePayment(id: string, patch: Partial<Pick<Payment, "amount" | "method" | "upiId" | "upiName" | "paidAt" | "reference" | "notes">>, by: string): Promise<void> {
  const row: Row = { editedBy: by, editedAt: nowIso() };
  for (const [k, v] of Object.entries(patch)) row[k] = String(v ?? "");
  if (!(await patchById("Payments", id, row))) throw new UserError("Payment not found");
}

/** Payments are never deleted. A correction voids the record and keeps the audit trail. */
export async function voidPayment(id: string, reason: string, by: string): Promise<void> {
  const ok = await patchById("Payments", id, { status: "void", voidReason: reason, voidedBy: by });
  if (!ok) throw new UserError("Payment not found");
}

// ---------- Reminders ----------

const toReminder = (r: Row): Reminder => ({
  id: r.id, clientId: r.clientId, clientName: r.clientName, mobile: r.mobile, dueDate: r.dueDate,
  message: r.message, status: r.status as ReminderStatus, requestedBy: r.requestedBy,
  approvedBy: r.approvedBy, approvedAt: r.approvedAt, sentBy: r.sentBy, sentAt: r.sentAt,
  createdAt: r.createdAt,
});

export async function listReminders(): Promise<Reminder[]> {
  return (await readTab("Reminders")).map((r) => toReminder(r.data));
}

export async function getReminder(id: string): Promise<Reminder | undefined> {
  const r = await findById("Reminders", id);
  return r ? toReminder(r.data) : undefined;
}

export async function createReminder(
  input: Pick<Reminder, "clientId" | "clientName" | "mobile" | "dueDate" | "message" | "requestedBy">,
  approvedBy = "",
): Promise<Reminder> {
  const rem: Reminder = {
    ...input, id: newId("REM"), status: approvedBy ? "Approved" : "Pending", approvedBy, approvedAt: approvedBy ? nowIso() : "",
    sentBy: "", sentAt: "", createdAt: nowIso(),
  };
  await appendRow("Reminders", rem as unknown as Row);
  return rem;
}

export async function updateReminder(id: string, patch: Partial<Reminder>): Promise<void> {
  const row: Row = {};
  for (const [k, v] of Object.entries(patch)) row[k] = String(v ?? "");
  if (!(await patchById("Reminders", id, row))) throw new UserError("Reminder not found");
}

// ---------- Audit log ----------

const toAudit = (r: Row): AuditEntry => ({
  id: r.id, at: r.at, userId: r.userId, userName: r.userName, action: r.action,
  entity: r.entity, entityId: r.entityId, detail: r.detail,
});

/**
 * Best effort: a logging failure must never break the user's action.
 * The log line is written after the response has been sent, so the user does not wait for it.
 */
export async function audit(
  actor: { id: string; name: string } | null,
  action: string,
  entity: string,
  entityId: string,
  detail = "",
): Promise<void> {
  const write = async () => {
    try {
      await auditNow(actor, action, entity, entityId, detail);
    } catch (e) {
      console.error("audit log write failed", e instanceof Error ? e.message : "unknown");
    }
  };
  try {
    after(write); // inside a request
  } catch {
    await write(); // scripts and tests have no request to wait for
  }
}

/**
 * Writes the entry before returning. For entries the next step reads back:
 * automation decisions, run locks and AI usage limits. Throws when the write fails.
 */
export async function auditNow(
  actor: { id: string; name: string } | null,
  action: string,
  entity: string,
  entityId: string,
  detail = "",
): Promise<void> {
  await appendRow("AuditLog", {
    id: newId("LOG"), at: nowIso(), userId: actor?.id ?? "", userName: actor?.name ?? "",
    action, entity, entityId, detail: detail.slice(0, 500),
  });
}

export async function listAudit(): Promise<AuditEntry[]> {
  return (await readTab("AuditLog")).map((r) => toAudit(r.data)).reverse();
}

// ---------- Settings (business info and terms, editable in the app) ----------

export async function listSettings(): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const r of await readTab("Settings")) out[r.data.key] = r.data.value;
  return out;
}

/** Saves the given settings: updates existing rows and appends new keys. */
export async function saveSettings(values: Record<string, string>, by: string): Promise<void> {
  const existing = new Map((await readTabFresh("Settings")).map((r) => [r.data.key, r]));
  const fresh: Row[] = [];
  const at = nowIso();
  for (const [key, value] of Object.entries(values)) {
    const row: Row = { key, value, updatedBy: by, updatedAt: at };
    const found = existing.get(key);
    if (!found) fresh.push(row);
    else if (found.data.value !== value) await updateRow("Settings", found.row, row);
  }
  if (fresh.length) await appendRows("Settings", fresh);
}

// ---------- Delete client, restore voided payment ----------

/**
 * Permanently deletes a client together with its notes, reminders and VOIDED payments.
 * Refuses if the client still has valid payments (void them first), so money records are never lost by accident.
 */
export async function deleteClientForever(id: string): Promise<{ notes: number; reminders: number; payments: number }> {
  // Same lock as cell updates: deleting rows moves the rows below, so no other write may be in flight.
  // "payments" first, so a payment being recorded right now cannot write to a row that is about to move.
  return withLock("payments", () => withLock("rows", async () => {
  const [payments, notes, reminders, clients] = await Promise.all([
    readTabFresh("Payments"), readTabFresh("Notes"), readTabFresh("Reminders"), readTabFresh("Clients"),
  ]);
  const mine = payments.filter((r) => r.data.clientId === id);
  if (mine.some((r) => r.data.status !== "void")) {
    throw new UserError("This client still has payments. Void them first, or archive the client instead.");
  }
  const clientRow = clients.find((r) => r.data.id === id);
  if (!clientRow) throw new UserError("Client not found");
  // Deleting the highest issued invoice number would hand the same number to the next payment.
  const highest = new Map<string, number>();
  const all = payments.map((r) => toPayment(r.data));
  const prefix = resolveSettings(Object.fromEntries((await readTabFresh("Settings")).map((r) => [r.data.key, r.data.value]))).invoicePrefix;
  const numberOf = (r: StoredRow) => parseInvoiceNo(invoiceNumber(toPayment(r.data), all, prefix));
  for (const r of payments) {
    const n = numberOf(r);
    if (n) highest.set(n.year, Math.max(highest.get(n.year) ?? 0, n.seq));
  }
  if (mine.some((r) => { const n = numberOf(r); return !!n && highest.get(n.year) === n.seq; })) {
    throw new UserError("This client holds the latest invoice number, which would be issued again. Archive the client instead.");
  }
  const myNotes = notes.filter((r) => r.data.clientId === id);
  const myReminders = reminders.filter((r) => r.data.clientId === id);
  // Children first, the client row last, so a failure never leaves a client without its history.
  await deleteRows("Payments", mine.map((r) => r.row));
  await deleteRows("Notes", myNotes.map((r) => r.row));
  await deleteRows("Reminders", myReminders.map((r) => r.row));
  await deleteRows("Clients", [clientRow.row]);
  return { notes: myNotes.length, reminders: myReminders.length, payments: mine.length };
  }));
}

/** Runs a balance check and its write together, in the same queue that records new payments. */
export const withPaymentLock = <T>(task: () => Promise<T>) => withLock("payments", task);

/** Makes a voided payment count again. */
export async function unvoidPayment(id: string): Promise<void> {
  const ok = await patchById("Payments", id, { status: "valid", voidReason: "", voidedBy: "" });
  if (!ok) throw new UserError("Payment not found");
}
