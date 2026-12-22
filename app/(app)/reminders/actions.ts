"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { audit, createReminder, getClient, getReminder, listPayments, listReminders, updateReminder } from "@/lib/db";
import { UserError, safeMessage, type FormState, invalid } from "@/lib/errors";
import { summarizeClient } from "@/lib/finance";
import { canApproveReminder, canViewClient, isManager } from "@/lib/permissions";
import { nowIso } from "@/lib/db";
import { firstError, reminderRequestSchema } from "@/lib/validation";

export async function requestReminderAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = reminderRequestSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return invalid(parsed.error);
  // The owner would only be approving their own request, so it goes straight to the send screen.
  const direct = user.role === "owner";
  let remId: string;
  try {
    const client = await getClient(parsed.data.clientId);
    if (!client || !canViewClient(user, client)) throw new UserError("Client not found");
    const payments = (await listPayments()).filter((p) => p.clientId === client.id);
    const s = summarizeClient(client, payments);
    if (s.nextAmount <= 0) throw new UserError("This client has no pending payment");
    const details = { mobile: client.whatsapp || client.mobile, dueDate: s.nextDue, message: parsed.data.message };
    // Pressing the button again must not pile up copies of an unsent reminder.
    const unsent = direct
      ? (await listReminders()).find((r) => r.clientId === client.id && r.status === "Approved" && r.dueDate === s.nextDue)
      : undefined;
    if (unsent) {
      await updateReminder(unsent.id, details);
      await audit(user, "reminder.edit", "reminder", unsent.id, client.id);
      remId = unsent.id;
    } else {
      const rem = await createReminder({ clientId: client.id, clientName: client.name, requestedBy: user.id, ...details }, direct ? user.id : "");
      await audit(user, direct ? "reminder.approved" : "reminder.request", "reminder", rem.id, client.id);
      remId = rem.id;
    }
  } catch (e) {
    return { error: safeMessage(e) };
  }
  redirect(direct ? `/reminders/${remId}` : `/reminders?notice=${encodeURIComponent("Reminder sent for approval")}`);
}

function fail(message: string): never {
  redirect("/reminders?error=" + encodeURIComponent(message));
}

export async function decideReminderAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const id = String(fd.get("id") ?? "");
  const decision = fd.get("decision") === "approve" ? "Approved" : "Rejected";
  const rem = await getReminder(id);
  if (!rem || rem.status !== "Pending") fail("This reminder is no longer pending");
  if (!canApproveReminder(user, rem.requestedBy)) fail("You cannot approve this reminder");
  const message = String(fd.get("message") ?? "").trim().slice(0, 1000) || rem.message;
  await updateReminder(id, {
    status: decision,
    message: decision === "Approved" ? message : rem.message,
    approvedBy: user.id,
    approvedAt: nowIso(),
  });
  await audit(user, `reminder.${decision.toLowerCase()}`, "reminder", id, rem.clientId);
  redirect(`/reminders?notice=${encodeURIComponent(`Reminder ${decision.toLowerCase()}`)}`);
}

export async function markSentAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const id = String(fd.get("id") ?? "");
  const rem = await getReminder(id);
  if (!rem || rem.status !== "Approved") fail("Only approved reminders can be marked as sent");
  const client = await getClient(rem.clientId);
  if (!client || !canViewClient(user, client)) fail("Client not found");
  const message = String(fd.get("message") ?? "").trim().slice(0, 1000) || rem.message;
  await updateReminder(id, { status: "Sent", message, sentBy: user.id, sentAt: nowIso() });
  await audit(user, "reminder.sent", "reminder", id, rem.clientId);
  redirect(`/reminders?notice=${encodeURIComponent("Marked as sent")}`);
}

export async function cancelReminderAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const id = String(fd.get("id") ?? "");
  const rem = await getReminder(id);
  if (!rem || (rem.status !== "Pending" && rem.status !== "Approved")) fail("Cannot cancel this reminder");
  const client = await getClient(rem.clientId);
  if (!client || !canViewClient(user, client)) fail("Client not found");
  const isOwnRequest = rem.requestedBy === user.id;
  if (!isOwnRequest && user.role === "staff") fail("You cannot cancel this reminder");
  await updateReminder(id, { status: "Cancelled" });
  await audit(user, "reminder.cancel", "reminder", id, rem.clientId);
  redirect(`/reminders?notice=${encodeURIComponent("Reminder cancelled")}`);
}

/** The person who asked for a reminder (or an admin/owner) can reword it while it is still waiting. */
export async function editReminderMessageAction(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const message = String(fd.get("message") ?? "").trim();
  if (!message) return { error: "Message is required" };
  if (message.length > 1000) return { error: "Message is too long" };
  try {
    const rem = await getReminder(id);
    if (!rem) throw new UserError("Reminder not found");
    if (rem.status !== "Pending") throw new UserError("Only a reminder that is still pending can be edited");
    if (rem.requestedBy !== user.id && !isManager(user)) throw new UserError("You cannot edit this reminder");
    const client = await getClient(rem.clientId);
    if (!client || !canViewClient(user, client)) throw new UserError("Client not found");
    await updateReminder(id, { message });
    await audit(user, "reminder.edit", "reminder", id, rem.clientId);
    refresh();
    return { ok: "Message updated" };
  } catch (e) {
    return { error: safeMessage(e) };
  }
}
