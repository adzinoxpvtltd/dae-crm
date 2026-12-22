"use server";

import { redirect } from "next/navigation";
import { requireManager } from "@/lib/auth";
import { auditNow, createReminder, getClient, listAudit, listPayments, listSettings, saveSettings, withLock } from "@/lib/db";
import { safeMessage, UserError } from "@/lib/errors";
import { summarizeClient } from "@/lib/finance";
import { MAX_ATTEMPTS, automationById, automationState, failedAttempts, handledKeys, settingKey } from "@/lib/intel/automations";
import { evaluate } from "@/lib/intel/run";
import { getSettings } from "@/lib/settings";
import { defaultReminderMessage } from "@/lib/utils";

const back = (kind: "notice" | "error", text: string): never => redirect(`/automations?${kind}=${encodeURIComponent(text)}`);

export async function setAutomationAction(fd: FormData): Promise<void> {
  const user = await requireManager();
  const def = automationById(String(fd.get("id") ?? ""));
  if (!def) return back("error", "Unknown automation");
  const on = fd.get("enabled") === "on";
  try {
    await saveSettings({ [settingKey(def.id)]: on ? "on" : "off" }, user.id);
    await auditNow(user, on ? "automation.enabled" : "automation.disabled", "automation", def.id);
  } catch (e) {
    back("error", safeMessage(e));
  }
  back("notice", `${def.name}: ${on ? "switched on" : "switched off"}`);
}

export async function runAutomationAction(fd: FormData): Promise<void> {
  const user = await requireManager();
  const def = automationById(String(fd.get("id") ?? ""));
  if (!def) return back("error", "Unknown automation");
  const outcome = await withLock(`automation:${def.id}`, async () => {
    const [saved, log] = await Promise.all([listSettings(), listAudit()]);
    if (saved[settingKey(def.id)] !== "on") return { error: "Switch this automation on first" };
    if (automationState(def.id, "on", log, 0).running) return { error: "This automation is already running" };
    await auditNow(user, "automation.run_started", "automation", def.id);
    try {
      const found = (await evaluate(def, user)).length;
      await auditNow(user, "automation.run", "automation", def.id, `${found} waiting`);
      return { notice: found ? `${found} item(s) waiting for you` : "Checked: nothing to do" };
    } catch (e) {
      await auditNow(user, "automation.run_failed", "automation", def.id, safeMessage(e));
      return { error: "The check failed. It is recorded in the history." };
    }
  }).catch((e) => ({ error: safeMessage(e), notice: undefined }));
  if (outcome.error) back("error", outcome.error);
  back("notice", outcome.notice!);
}

export async function decideProposalAction(fd: FormData): Promise<void> {
  const user = await requireManager();
  const def = automationById(String(fd.get("id") ?? ""));
  if (!def) return back("error", "Unknown automation");
  const key = String(fd.get("key") ?? "");
  const approve = fd.get("decision") === "approve";

  // One decision at a time, re-checked against the records: a double click cannot create two reminders.
  const outcome = await withLock("automation:decide", async () => {
    const [saved, log] = await Promise.all([listSettings(), listAudit()]);
    if (saved[settingKey(def.id)] !== "on") return { error: "This automation is switched off" };
    if (handledKeys(log).has(key)) return { error: "This item was already handled" };
    if (approve && failedAttempts(log, key) >= MAX_ATTEMPTS) return { error: "This item failed too often. Create the reminder from the client page." };
    const proposal = (await evaluate(def, user)).find((p) => p.key === key);
    if (!proposal) return { error: "This item no longer applies" };
    if (!approve) {
      await auditNow(user, "automation.dismissed", "automation", key, def.id);
      return { notice: "Dismissed" };
    }
    if (proposal.kind !== "create-reminder") return { error: "There is nothing to approve for this item" };
    try {
      const client = await getClient(proposal.clientId);
      if (!client) throw new UserError("Client not found");
      const payments = (await listPayments()).filter((p) => p.clientId === client.id);
      const s = summarizeClient(client, payments);
      if (s.nextAmount <= 0) throw new UserError("This client has no pending payment");
      const settings = await getSettings();
      const message = defaultReminderMessage({ clientName: client.name, outstanding: s.nextAmount, dueDate: s.nextDue, business: settings.businessName, upiId: settings.businessUpiId });
      // Always Pending, also for the owner: sending still needs the normal approval step.
      const rem = await createReminder({ clientId: client.id, clientName: client.name, mobile: client.whatsapp || client.mobile, dueDate: s.nextDue, message, requestedBy: user.id });
      await auditNow(user, "reminder.request", "reminder", rem.id, client.id);
      await auditNow(user, "automation.approved", "automation", key, def.id);
      return { notice: "Reminder created. It is waiting in the approval queue." };
    } catch (e) {
      await auditNow(user, "automation.failed", "automation", key, safeMessage(e));
      return { error: safeMessage(e) };
    }
  }).catch((e) => ({ error: safeMessage(e), notice: undefined }));
  if (outcome.error) back("error", outcome.error);
  back("notice", outcome.notice!);
}
