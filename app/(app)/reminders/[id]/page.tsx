import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getClient, getReminder, listClients, listReminders, listUsers } from "@/lib/db";
import { canApproveReminder, canViewClient, isManager } from "@/lib/permissions";
import { formatDate, formatDateTime } from "@/lib/utils";
import { WhatsAppSender } from "@/components/WhatsAppSender";
import { Badge, PageHeader } from "@/components/ui";
import { ActionForm } from "@/components/ActionForm";
import { decideReminderAction, editReminderMessageAction, markSentAction } from "../actions";

export default async function ReminderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const [reminders, clients, users] = await Promise.all([listReminders(), listClients(), listUsers()]);
  const rem = reminders.find((r) => r.id === id);
  if (!rem) notFound();
  const client = clients.find((c) => c.id === rem.clientId);
  if (!client || !canViewClient(user, client)) notFound();
  const nameOf = new Map(users.map((u) => [u.id, u.name]));

  return (
    <>
      <PageHeader title={`Reminder for ${rem.clientName}`} subtitle={`${rem.id} · due ${formatDate(rem.dueDate)}`} actions={<Badge value={rem.status} />} />
      <div className="card max-w-2xl p-6 sm:p-7">
        <p className="mb-4 text-sm text-muted">
          Requested by {nameOf.get(rem.requestedBy) ?? "-"} on {formatDateTime(rem.createdAt)} · WhatsApp {rem.mobile}
        </p>

        {rem.status === "Pending" && isManager(user) && canApproveReminder(user, rem.requestedBy) && (
          <form action={decideReminderAction} className="space-y-4">
            <input type="hidden" name="id" value={rem.id} />
            <div>
              <label htmlFor="message" className="label">Message (you can edit before approving)</label>
              <textarea id="message" name="message" rows={8} maxLength={1000} defaultValue={rem.message} className="input" />
            </div>
            <div className="flex gap-3">
              <button type="submit" name="decision" value="approve" className="btn-primary">Approve</button>
              <button type="submit" name="decision" value="reject" className="btn-danger">Reject</button>
            </div>
          </form>
        )}

        {rem.status === "Pending" && !(isManager(user) && canApproveReminder(user, rem.requestedBy)) && (
          <>
            {rem.requestedBy === user.id || isManager(user) ? (
              <ActionForm action={editReminderMessageAction.bind(null, rem.id)} submitLabel="Save message" keepValues>
                <div>
                  <label htmlFor="message" className="label">Message (you can edit it until it is approved)</label>
                  <textarea id="message" name="message" rows={8} maxLength={1000} required defaultValue={rem.message} className="input" />
                </div>
              </ActionForm>
            ) : (
              <p className="whitespace-pre-wrap rounded-2xl rounded-tl-sm border border-ok/25 bg-ok/10 p-4 text-sm leading-relaxed text-strong">{rem.message}</p>
            )}
            <p className="mt-3 text-sm text-muted">Waiting for approval from an admin or the owner.</p>
          </>
        )}

        {rem.status === "Approved" && (
          <WhatsAppSender mobile={rem.mobile} initialMessage={rem.message} markSent={markSentAction} reminderId={rem.id} />
        )}

        {(rem.status === "Sent" || rem.status === "Rejected" || rem.status === "Cancelled") && (
          <>
            <p className="whitespace-pre-wrap rounded-2xl rounded-tl-sm border border-ok/25 bg-ok/10 p-4 text-sm leading-relaxed text-strong">{rem.message}</p>
            {rem.approvedBy && <p className="mt-3 text-sm text-muted">Decided by {nameOf.get(rem.approvedBy) ?? "-"} on {formatDateTime(rem.approvedAt)}</p>}
            {rem.sentAt && <p className="text-sm text-muted">Marked sent by {nameOf.get(rem.sentBy) ?? "-"} on {formatDateTime(rem.sentAt)}</p>}
          </>
        )}
      </div>
    </>
  );
}
