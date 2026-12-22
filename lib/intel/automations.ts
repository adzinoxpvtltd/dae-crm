/**
 * Automation rules. Each rule reads records and returns proposals: it never writes, sends or deletes.
 * The only change an automation can lead to is a Pending reminder, created after a manager approves
 * it, which then goes through the normal reminder approval before anything can be sent.
 */
import type { Client, Note, Payment, Reminder } from "../types";
import { dateIST, daysUntil, formatDate, formatINR, todayIST } from "../utils";
import { followUps, summaries } from "./insights";

export type ProposalKind = "create-reminder" | "open";

export interface Proposal {
  /** Stable for the same underlying event, so it is never acted on twice. */
  key: string;
  kind: ProposalKind;
  clientId: string;
  title: string;
  detail: string;
  href: string;
}

export interface AutomationInput {
  clients: Client[];
  payments: Payment[];
  reminders: Reminder[];
  notes: Note[];
  /** ISO time of the latest backup download, empty if none is recorded. */
  lastBackupAt: string;
  today?: string;
}

export interface AutomationDef {
  id: string;
  name: string;
  trigger: string;
  conditions: string;
  action: string;
  permission: string;
  evaluate: (input: AutomationInput) => Proposal[];
}

const recentDays = (iso: string, today: string, days: number) => {
  const d = dateIST(iso);
  if (!d) return false;
  const age = -daysUntil(d, today);
  return age >= 0 && age <= days;
};
const clientHref = (id: string) => `/clients/${encodeURIComponent(id)}`;

/** Reminder proposals: money due or overdue with no live reminder for that due date. */
function reminderProposals(input: AutomationInput, kind: "overdue" | "due-soon"): Proposal[] {
  const today = input.today ?? todayIST();
  return followUps({ ...input, notes: [] }, today)
    .filter((f) => f.kind === kind && (!f.reminder || f.reminder.stale) && (kind === "overdue" || daysUntil(f.dueDate, today) <= 3))
    .map((f) => ({
      // A follow-up after an old sent reminder is a new event, so it gets its own key.
      key: `${kind}:${f.clientId}:${f.dueDate}${f.reminder ? `:after-${f.reminder.id}` : ""}`,
      kind: "create-reminder",
      clientId: f.clientId,
      title: f.name,
      detail: `${f.reason}. Approving creates a reminder that still needs the normal approval before it can be sent.`,
      href: clientHref(f.clientId),
    }));
}

export const AUTOMATIONS: AutomationDef[] = [
  {
    id: "overdue-reminder",
    name: "Prepare reminders for overdue payments",
    trigger: "Payment overdue",
    conditions: "Overdue balance, and no reminder for that due date (or the last one was sent over a week ago)",
    action: "Propose a payment reminder for approval",
    permission: "Owner or admin",
    evaluate: (i) => reminderProposals(i, "overdue"),
  },
  {
    id: "due-reminder",
    name: "Prepare reminders for payments due soon",
    trigger: "Reminder due",
    conditions: "Payment due within 3 days and no reminder exists for that due date",
    action: "Propose a payment reminder for approval",
    permission: "Owner or admin",
    evaluate: (i) => reminderProposals(i, "due-soon"),
  },
  {
    id: "new-client",
    name: "Welcome new clients",
    trigger: "New client added",
    conditions: "Client added in the last 3 days",
    action: "Suggest a welcome message draft",
    permission: "Owner or admin",
    evaluate: (i) => {
      const today = i.today ?? todayIST();
      return i.clients.filter((c) => c.status !== "archived" && recentDays(c.createdAt, today, 3)).map((c) => ({
        key: `new-client:${c.id}`, kind: "open" as const, clientId: c.id, title: c.name,
        detail: `Added on ${formatDate(dateIST(c.createdAt))}. Draft a welcome message and send it yourself.`,
        href: `/intelligence?client=${encodeURIComponent(c.id)}&purpose=welcome#drafts`,
      }));
    },
  },
  {
    id: "payment-recorded",
    name: "Confirm recorded payments",
    trigger: "Payment recorded",
    conditions: "Valid payment recorded in the last 2 days",
    action: "Suggest a payment confirmation draft",
    permission: "Owner or admin",
    evaluate: (i) => {
      const today = i.today ?? todayIST();
      const live = new Set(summaries(i, today).map((x) => x.c.id));
      return i.payments.filter((p) => p.status === "valid" && live.has(p.clientId) && recentDays(p.createdAt, today, 2)).map((p) => ({
        key: `payment:${p.id}`, kind: "open" as const, clientId: p.clientId, title: p.clientName,
        detail: `${formatINR(p.amount)} recorded. Share the receipt or draft a confirmation.`,
        href: `/intelligence?client=${encodeURIComponent(p.clientId)}&purpose=payment_confirmation#drafts`,
      }));
    },
  },
  {
    id: "approval-pending",
    name: "Watch for waiting approvals",
    trigger: "Reminder approval pending",
    conditions: "Reminder has been Pending for 1 day or more",
    action: "Point a manager to the approval",
    permission: "Owner or admin",
    evaluate: (i) => {
      const today = i.today ?? todayIST();
      return i.reminders.filter((r) => r.status === "Pending" && dateIST(r.createdAt) < today).map((r) => ({
        key: `approval:${r.id}`, kind: "open" as const, clientId: r.clientId, title: r.clientName,
        detail: `Requested on ${formatDate(dateIST(r.createdAt))} and not yet approved.`, href: `/reminders/${encodeURIComponent(r.id)}`,
      }));
    },
  },
  {
    id: "backup-status",
    name: "Check backup status",
    trigger: "Backup status",
    conditions: "No backup downloaded in the last 7 days",
    action: "Ask the owner to download a backup",
    permission: "Owner or admin see it; only the owner can download",
    evaluate: (i) => {
      const today = i.today ?? todayIST();
      if (i.lastBackupAt && recentDays(i.lastBackupAt, today, 7)) return [];
      return [{
        // The week is part of the key: dismissing the warning hides it for that week only.
        key: `backup:${i.lastBackupAt ? dateIST(i.lastBackupAt) : "never"}:w${Math.floor(Date.parse(`${today}T00:00:00Z`) / (7 * 86400_000))}`, kind: "open", clientId: "",
        title: "Backup is due",
        detail: i.lastBackupAt ? `Last backup downloaded on ${formatDate(dateIST(i.lastBackupAt))}.` : "No backup download is recorded.",
        href: "/backup",
      }];
    },
  },
];

export const automationById = (id: string) => AUTOMATIONS.find((a) => a.id === id);

export type AutomationStatus = "Draft" | "Disabled" | "Active" | "Running" | "Completed" | "Failed" | "Awaiting approval";

/** Settings key holding "on" or "off" for one automation. Unset means the automation was never switched on. */
export const settingKey = (id: string) => `automation.${id}`;

/** A run that started this recently without finishing blocks a second run of the same automation. */
export const RUN_LOCK_MS = 2 * 60_000;
export const MAX_PROPOSALS = 50;
export const MAX_ATTEMPTS = 3;

export interface LogRow { at: string; action: string; entityId: string; detail: string }

/** Keys that were already approved or dismissed: they are never proposed again. */
export function handledKeys(log: LogRow[]): Set<string> {
  return new Set(log.filter((l) => l.action === "automation.approved" || l.action === "automation.dismissed").map((l) => l.entityId));
}

/** How often creating the reminder has failed for a proposal. */
export function failedAttempts(log: LogRow[], key: string): number {
  return log.filter((l) => l.action === "automation.failed" && l.entityId === key).length;
}

/** `log` is newest first, as listAudit returns it. */
export function automationState(id: string, flag: string | undefined, log: LogRow[], waiting: number, now = Date.now()) {
  const mine = log.filter((l) => l.entityId === id && l.action.startsWith("automation.run"));
  const last = mine[0];
  const running = !!last && last.action === "automation.run_started" && now - Date.parse(last.at) < RUN_LOCK_MS;
  const status: AutomationStatus =
    flag === undefined ? "Draft"
      : flag !== "on" ? "Disabled"
        : running ? "Running"
          : waiting > 0 ? "Awaiting approval"
            : last?.action === "automation.run_failed" ? "Failed"
              : last?.action === "automation.run" ? "Completed"
                : "Active";
  return { status, running, lastRun: mine.find((l) => l.action !== "automation.run_started") ?? null };
}
