"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import {
  audit, buildClient, createClient, createNote, createPayment, deleteClientForever, deleteNote, getClient, getNote, listPayments, listUsers, setNoteDone, updateClient, updateNote,
} from "@/lib/db";
import { UserError, safeMessage, type FormState, invalid, invalidWithPrefix } from "@/lib/errors";
import { pausesAfterReopen, rateFor, summarizeClient } from "@/lib/finance";
import { canViewClient, isManager } from "@/lib/permissions";
import { formatINR, todayIST } from "@/lib/utils";
import {
  clientSchema, linkEditSchema, linkSchema, noteEditSchema, noteSchema, paymentSchema, rateChangeSchema,
} from "@/lib/validation";
import type { Client, User } from "@/lib/types";

const notice = (id: string, message: string) => `/clients/${id}?notice=${encodeURIComponent(message)}`;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

async function resolveAssignee(actor: User, requested: string): Promise<string> {
  if (!isManager(actor)) return actor.id; // staff can only keep clients for themselves
  if (!requested) return actor.id;
  const target = (await listUsers()).find((u) => u.id === requested && u.status === "active");
  if (!target) throw new UserError("Choose a valid active staff member");
  return target.id;
}

async function loadVisible(user: User, id: string): Promise<Client> {
  const c = await getClient(id);
  if (!c || !canViewClient(user, c)) throw new UserError("Client not found");
  return c;
}

export async function createClientAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const raw = Object.fromEntries(fd);
  const parsed = clientSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);

  // Optional first payment, recorded together with the client.
  let pay: ReturnType<typeof paymentSchema.parse> | null = null;
  if (raw.pay_enabled === "1") {
    const pp = paymentSchema.safeParse({
      clientId: "new", amount: raw.pay_amount, method: raw.pay_method, upiId: raw.pay_upiId, upiName: raw.pay_upiName,
      paidAt: raw.pay_paidAt, reference: raw.pay_reference, notes: raw.pay_notes, token: raw.pay_token,
    });
    if (!pp.success) return invalidWithPrefix(pp.error, "pay_");
    pay = pp.data;
  }

  let id: string;
  let paymentId = "";
  let paymentFailed = "";
  try {
    const { stage, ...data } = parsed.data;
    const assignedTo = await resolveAssignee(user, data.assignedTo);
    const input = { ...data, assignedTo, createdBy: user.id, status: stage ?? "active" } as const;

    if (pay) {
      // Check the amount against what this client can pay, before anything is saved.
      const { maxPayable } = summarizeClient(buildClient(input), []);
      if (pay.amount > maxPayable) {
        const message = maxPayable > 0
          ? `Amount is too high. At most ${formatINR(maxPayable)} can be recorded for this client`
          : "A payment cannot be recorded for this client yet (leads are not billed until activated)";
        return { error: message, fieldErrors: { pay_amount: message } };
      }
    }

    const c = await createClient(input);
    await audit(user, "client.create", "client", c.id, c.name);
    id = c.id;

    // From here on the client exists. If the payment fails, the form must not be shown again:
    // sending it a second time would create the same client twice.
    if (pay) try {
      const { payment } = await createPayment({
        clientId: c.id,
        clientName: c.name,
        amount: pay.amount,
        method: pay.method,
        upiId: pay.method === "UPI" ? pay.upiId : "",
        upiName: pay.method === "UPI" ? pay.upiName : "",
        paidAt: pay.paidAt,
        reference: pay.reference,
        notes: pay.notes,
        idempotencyKey: pay.token,
        recordedBy: user.id,
      });
      await audit(user, "payment.create", "payment", payment.id, `${c.id} ${formatINR(pay.amount)}`);
      paymentId = payment.id;
    } catch (e) {
      paymentFailed = safeMessage(e);
    }
  } catch (e) {
    return { error: safeMessage(e) };
  }
  if (paymentFailed) {
    redirect(`/clients/${id}?error=${encodeURIComponent(`The client is saved, but the first payment could not be confirmed (${paymentFailed}). Check Payment history below. If it is not there, use Add payment.`)}`);
  }
  redirect(paymentId ? `/payments/${paymentId}/receipt?saved=1` : notice(id, "Client saved"));
}

export async function updateClientAction(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = clientSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return invalid(parsed.error);
  try {
    const existing = await loadVisible(user, id);
    const { stage: _stage, ...d } = parsed.data;
    // Staff may update contact details and dates, but not billing or assignment.
    // Managers may also correct billing. A change of type or monthly amount restarts the price history
    // from the first due date (use "Change monthly amount" to change only future months).
    let patch: Partial<Client>;
    const notes: string[] = [];
    if (isManager(user)) {
      const billingChanged = d.billingType !== existing.billingType || d.monthlyAmount !== existing.monthlyAmount;
      let rateHistory = existing.rateHistory;
      if (d.billingType === "monthly") {
        if (billingChanged) rateHistory = [{ from: d.dueDate, amount: d.monthlyAmount }];
        else if (d.dueDate !== existing.dueDate) {
          // The first due date moved: keep the first price entry attached to it.
          rateHistory = rateHistory.map((r) => (r.from === existing.dueDate ? { ...r, from: d.dueDate } : r));
        }
      } else {
        rateHistory = [];
      }
      if (d.billingType !== existing.billingType) notes.push(`billing ${existing.billingType} -> ${d.billingType}`);
      if (d.monthlyAmount !== existing.monthlyAmount) notes.push(`monthly ${existing.monthlyAmount} -> ${d.monthlyAmount}`);
      if (d.totalAmount !== existing.totalAmount) notes.push(`total ${existing.totalAmount} -> ${d.totalAmount}`);
      patch = { ...d, rateHistory, assignedTo: await resolveAssignee(user, d.assignedTo) };
    } else {
      patch = {
        ...d,
        billingType: existing.billingType,
        monthlyAmount: existing.monthlyAmount,
        totalAmount: existing.totalAmount,
        assignedTo: existing.assignedTo,
      };
    }
    await updateClient(id, patch);
    await audit(user, "client.update", "client", id, [existing.name, ...notes].join("; "));
  } catch (e) {
    return { error: safeMessage(e) };
  }
  redirect(notice(id, "Client updated"));
}

export async function setClientArchivedAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  if (!isManager(user)) redirect("/clients");
  const id = String(fd.get("id") ?? "");
  const archive = fd.get("archive") === "1";
  const existing = await getClient(id);
  if (!existing) redirect("/clients");
  const restored = existing.closedOn ? "closed" : existing.pauses.some((p) => !p.to) ? "paused" : "active";
  await updateClient(id, { status: archive ? "archived" : restored });
  await audit(user, archive ? "client.archive" : "client.restore", "client", id, existing.name);
  redirect(notice(id, archive ? "Client archived" : "Client restored"));
}

/** Change the monthly amount from a given month onward. Months already paid keep their old price. */
export async function changeRateAction(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  if (!isManager(user)) return { error: "Only an admin or the owner can change billing" };
  const parsed = rateChangeSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return invalid(parsed.error);
  try {
    const c = await getClient(id);
    if (!c) throw new UserError("Client not found");
    if (c.billingType !== "monthly") throw new UserError("This client is billed one-time");
    const payments = (await listPayments()).filter((p) => p.clientId === id);
    const s = summarizeClient(c, payments);
    if (s.nextDue && parsed.data.from < s.nextDue) {
      throw new UserError(`New amount can start from ${s.nextDue} or later. Earlier months are already paid or being paid.`);
    }
    const before = rateFor(c, parsed.data.from);
    const history = [...(c.rateHistory.length ? c.rateHistory : [{ from: c.dueDate, amount: c.monthlyAmount }])]
      .filter((r) => r.from !== parsed.data.from);
    history.push({ from: parsed.data.from, amount: parsed.data.amount });
    history.sort((a, b) => a.from.localeCompare(b.from));
    await updateClient(id, { rateHistory: history, monthlyAmount: history[history.length - 1].amount });
    await audit(user, "client.rate_change", "client", id, `${formatINR(before)} -> ${formatINR(parsed.data.amount)} from ${parsed.data.from}`);
  } catch (e) {
    return { error: safeMessage(e) };
  }
  redirect(notice(id, "Monthly amount updated"));
}

/** Pause, resume, close, reopen or activate a client. Managers only. */
export async function setStageAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  if (!isManager(user)) redirect("/clients");
  const id = String(fd.get("id") ?? "");
  const op = String(fd.get("op") ?? "");
  const rawDate = String(fd.get("date") ?? "");
  const date = DATE.test(rawDate) ? rawDate : todayIST();
  const c = await getClient(id);
  if (!c) redirect("/clients");
  const fail = (m: string): never => redirect(`/clients/${id}?error=${encodeURIComponent(m)}`);
  const closeOpenPause = () => c.pauses.map((p, i) => (i === c.pauses.length - 1 && !p.to ? { ...p, to: date } : p));

  const openPause = c.pauses.at(-1);
  if ((op === "resume" || op === "close") && openPause && !openPause.to && date < openPause.from) {
    fail(`The date cannot be before the pause started (${openPause.from})`);
  }

  if (op === "pause") {
    if (c.status !== "active") fail("Only an active client can be paused");
    await updateClient(id, { status: "paused", pauses: [...c.pauses, { from: date, to: "" }] });
  } else if (op === "resume") {
    if (c.status !== "paused") fail("This client is not paused");
    await updateClient(id, { status: "active", pauses: closeOpenPause() });
  } else if (op === "close") {
    if (c.status !== "active" && c.status !== "paused") fail("Only an active or paused client can be closed");
    await updateClient(id, { status: "closed", closedOn: date, pauses: closeOpenPause() });
  } else if (op === "reopen") {
    if (c.status !== "closed") fail("This client is not closed");
    await updateClient(id, { status: "active", closedOn: "", pauses: pausesAfterReopen(c, todayIST()) });
  } else if (op === "activate") {
    if (c.status !== "lead") fail("This client is not a lead");
    if (!DATE.test(rawDate)) fail("Choose the first due date");
    // Billing starts from the chosen date, not from the date typed when the lead was first saved.
    await updateClient(id, {
      status: "active", dueDate: date,
      rateHistory: c.billingType === "monthly" ? [{ from: date, amount: c.monthlyAmount }] : [],
    });
  } else {
    fail("Unknown action");
  }
  await audit(user, `client.${op}`, "client", id, `${c.name} on ${date}`);
  const labels: Record<string, string> = {
    pause: "Client paused", resume: "Client resumed", close: "Client closed", reopen: "Client reopened", activate: "Lead activated",
  };
  redirect(notice(id, labels[op]));
}

export async function addNoteAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = noteSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return invalid(parsed.error);
  try {
    await loadVisible(user, parsed.data.clientId);
    await createNote({ ...parsed.data, kind: "note", url: "", createdBy: user.id });
    await audit(user, "note.add", "client", parsed.data.clientId, parsed.data.followUpOn ? `follow-up ${parsed.data.followUpOn}` : "");
    refresh(); // show the new note without a manual reload
    return { ok: "Note saved" };
  } catch (e) {
    return { error: safeMessage(e) };
  }
}

export async function addLinkAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = linkSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return invalid(parsed.error);
  try {
    await loadVisible(user, parsed.data.clientId);
    await createNote({ ...parsed.data, kind: "link", followUpOn: "", createdBy: user.id });
    await audit(user, "link.add", "client", parsed.data.clientId, parsed.data.text);
    refresh();
    return { ok: "Link added" };
  } catch (e) {
    return { error: safeMessage(e) };
  }
}

/** Marks a follow-up as done, or removes a link. */
export async function resolveNoteAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const note = await getNote(String(fd.get("id") ?? ""));
  if (!note) redirect("/clients");
  const client = await getClient(note.clientId);
  if (!client || !canViewClient(user, client)) redirect("/clients");
  // Any assigned person may close a follow-up; removing a link is for its writer or a manager.
  if (note.kind === "link" && !isManager(user) && note.createdBy !== user.id) redirect(`/clients/${note.clientId}`);
  await setNoteDone(note.id, true);
  await audit(user, note.kind === "link" ? "link.remove" : "note.done", "client", note.clientId);
  redirect(notice(note.clientId, note.kind === "link" ? "Link removed" : "Follow-up marked done"));
}

/** Notes and links can be changed by whoever wrote them, or by an admin or the owner. */
async function loadEditableNote(user: User, noteId: string) {
  const note = await getNote(noteId);
  if (!note) throw new UserError("Note not found");
  await loadVisible(user, note.clientId);
  if (!isManager(user) && note.createdBy !== user.id) throw new UserError("You can only change your own notes");
  return note;
}

export async function editNoteAction(noteId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = noteEditSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  let clientId: string;
  try {
    const note = await loadEditableNote(user, noteId);
    clientId = note.clientId;
    await updateNote(noteId, { text: parsed.data.text, followUpOn: parsed.data.followUpOn });
    await audit(user, "note.edit", "client", clientId);
  } catch (e) {
    return { error: safeMessage(e) };
  }
  redirect(notice(clientId, "Note updated"));
}

export async function editLinkAction(noteId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = linkEditSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  let clientId: string;
  try {
    const note = await loadEditableNote(user, noteId);
    clientId = note.clientId;
    await updateNote(noteId, { text: parsed.data.text, url: parsed.data.url });
    await audit(user, "link.edit", "client", clientId);
  } catch (e) {
    return { error: safeMessage(e) };
  }
  redirect(notice(clientId, "Link updated"));
}

export async function deleteNoteAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const id = String(fd.get("id") ?? "");
  let clientId = "";
  try {
    const note = await loadEditableNote(user, id);
    clientId = note.clientId;
    await deleteNote(id);
    await audit(user, note.kind === "link" ? "link.delete" : "note.delete", "client", clientId);
  } catch {
    redirect("/clients");
  }
  redirect(notice(clientId, "Deleted"));
}

/** Owner/admin: permanently delete a client. The client's name must be typed to confirm. */
export async function deleteClientAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  if (!isManager(user)) redirect("/clients");
  const id = String(fd.get("id") ?? "");
  const typed = String(fd.get("confirm") ?? "").trim().toLowerCase();
  const c = await getClient(id);
  if (!c) redirect("/clients");
  const fail = (m: string): never => redirect(`/clients/${id}?error=${encodeURIComponent(m)}`);
  if (typed !== c.name.trim().toLowerCase()) fail("The name you typed did not match, so nothing was deleted.");
  let removed: { notes: number; reminders: number; payments: number };
  try {
    removed = await deleteClientForever(id);
  } catch (e) {
    return fail(safeMessage(e));
  }
  await audit(user, "client.delete", "client", id, `${c.name} deleted (${removed.notes} notes, ${removed.reminders} reminders, ${removed.payments} voided payments)`);
  redirect(`/clients?notice=${encodeURIComponent("Client deleted")}`);
}
