import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getClient, getReminder, listClients, listReminders, listUsers } from "@/lib/db";
import { canApproveReminder, canViewClient, isManager } from "@/lib/permissions";
import { formatDate, formatDateTime } from "@/lib/utils";
import { WhatsAppSender } from "@/components/WhatsAppSender";
import { Badge, DueBadge, PageHeader } from "@/components/ui";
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
  const open = rem.status === "Pending" || rem.status === "Approved";
  const who = (userId: string, at: string) => `${nameOf.get(userId) ?? "-"} · ${formatDateTime(at)}`;

  // Built only from what is stored on the reminder. A cancellation has no time of its own.
  const steps: { label: string; note: string; done: boolean; bad?: boolean }[] = [
    { label: "Requested", note: who(rem.requestedBy, rem.createdAt), done: true },
    rem.approvedBy
      ? { label: rem.status === "Rejected" ? "Rejected" : "Approved", note: who(rem.approvedBy, rem.approvedAt), done: true, bad: rem.status === "Rejected" }
      : { label: "Approval", note: rem.status === "Pending" ? "Waiting for approval" : "Not decided", done: false },
    ...(rem.status === "Rejected"
      ? []
      : rem.status === "Cancelled"
        ? [{ label: "Cancelled", note: "Not sent", done: true, bad: true }]
        : [{ label: "Sent", note: rem.sentAt ? who(rem.sentBy, rem.sentAt) : "Not sent yet", done: !!rem.sentAt }]),
  ];
  const bubble = <p className="whitespace-pre-wrap break-words rounded-xl border border-line-soft bg-ink-900 p-4 text-sm leading-relaxed text-strong">{rem.message}</p>;

  return (
    <>
      <PageHeader title={`Reminder for ${rem.clientName}`} subtitle={`${rem.id} · due ${formatDate(rem.dueDate)}`} actions={<Badge value={rem.status} />} />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <section className="card min-w-0 p-6 sm:p-7" aria-labelledby="msg-h">
        <h2 id="msg-h" className="display mb-4 text-lg">Message</h2>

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
              bubble
            )}
            <p className="mt-3 text-sm text-muted">Waiting for approval from an admin or the owner.</p>
          </>
        )}

        {rem.status === "Approved" && (
          <WhatsAppSender mobile={rem.mobile} initialMessage={rem.message} markSent={markSentAction} reminderId={rem.id} />
        )}

        {(rem.status === "Sent" || rem.status === "Rejected" || rem.status === "Cancelled") && (
          <>
            {bubble}
          </>
        )}
      </section>

      <div className="grid min-w-0 gap-4">
        <section className="card p-6" aria-labelledby="client-h">
          <h2 id="client-h" className="display mb-4 text-lg">Client</h2>
          <Link href={`/clients/${client.id}`} className="flex min-h-11 items-center gap-3">
            <span aria-hidden className="avatar size-10">{client.name.slice(0, 1).toUpperCase()}</span>
            <span className="min-w-0 truncate font-semibold text-strong hover:text-accent-400">{client.name}</span>
          </Link>
          <dl className="mt-3 divide-y divide-line-soft text-sm">
            <div className="flex justify-between gap-3 py-2.5"><dt className="text-muted">WhatsApp</dt><dd className="text-strong">{rem.mobile}</dd></div>
            <div className="flex justify-between gap-3 py-2.5"><dt className="text-muted">Due date</dt><dd className="text-right text-strong">{formatDate(rem.dueDate)}<DueBadge date={rem.dueDate} show={open} /></dd></div>
            <div className="flex justify-between gap-3 py-2.5"><dt className="text-muted">Assigned to</dt><dd className="min-w-0 truncate text-strong">{nameOf.get(client.assignedTo) ?? "-"}</dd></div>
          </dl>
        </section>

        <section className="card p-6" aria-labelledby="time-h">
          <h2 id="time-h" className="display mb-4 text-lg">Status</h2>
          <ol className="space-y-4 border-l border-line-soft pl-4">
            {steps.map((st) => (
              <li key={st.label} className="relative text-sm">
                <span aria-hidden className={`absolute -left-[20px] top-1.5 size-[7px] rounded-full ${!st.done ? "border border-line bg-ink-800" : st.bad ? "bg-bad" : "bg-accent-400"}`} />
                <p className={`font-semibold ${st.done ? "text-strong" : "text-muted"}`}>{st.label}</p>
                <p className="text-xs text-muted">{st.note}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>
      </div>
    </>
  );
}
