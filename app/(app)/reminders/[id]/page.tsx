import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { listClients, listPayments, listReminders, listUsers } from "@/lib/db";
import { summarizeClient } from "@/lib/finance";
import { canApproveReminder, canViewClient, isManager } from "@/lib/permissions";
import { formatDate, formatDateTime, formatINR } from "@/lib/utils";
import { ConfirmForm } from "@/components/ConfirmForm";
import { WhatsAppSender } from "@/components/WhatsAppSender";
import { Badge, DueBadge, PageHeader } from "@/components/ui";
import { ActionForm } from "@/components/ActionForm";
import { cancelReminderAction, decideReminderAction, editReminderMessageAction, markSentAction } from "../actions";

export default async function ReminderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const [reminders, clients, users, payments] = await Promise.all([listReminders(), listClients(), listUsers(), listPayments()]);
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
  const money = summarizeClient(client, payments);
  const history = reminders
    .filter((r) => r.clientId === client.id && r.id !== rem.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const canDecide = rem.status === "Pending" && isManager(user) && canApproveReminder(user, rem.requestedBy);
  const canCancel = open && (isManager(user) || rem.requestedBy === user.id);
  const bubble = <p className="whitespace-pre-wrap break-words rounded-xl border border-line-soft bg-ink-900 p-4 text-sm leading-relaxed text-strong">{rem.message}</p>;

  return (
    <>
      <PageHeader title={`Reminder for ${rem.clientName}`} subtitle={`${rem.id} · due ${formatDate(rem.dueDate)}`} actions={<Badge value={rem.status} />} />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <section className="card min-w-0 p-6 sm:p-7" aria-labelledby="msg-h">
        <h2 id="msg-h" className="display mb-4 text-lg">Message</h2>

        {open && money.nextDue !== rem.dueDate && (
          <p role="status" className="mb-4 rounded-xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm text-strong">
            This reminder was written for {formatDate(rem.dueDate)}. The client&apos;s figures have changed since
            {money.nextAmount > 0 && money.nextDue ? `: next due is ${formatINR(money.nextAmount)} on ${formatDate(money.nextDue)}` : ": nothing is due now"}.
            Check the message before you approve or send it.
          </p>
        )}

        {canDecide && (
          <>
            {bubble}
            <div className="mt-4 flex flex-wrap gap-3">
              <ConfirmForm
                action={decideReminderAction}
                label="Review & approve"
                title="Approve reminder"
                tone="confirm"
                confirmLabel="Approve"
                confirmMessage="Approve this reminder? You can edit the message first. Nothing is sent automatically."
                className="btn-primary min-h-11"
                dialogFields={
                  <>
                    <label htmlFor="message" className="label">Message</label>
                    <textarea id="message" name="message" rows={6} maxLength={1000} defaultValue={rem.message} className="input" />
                  </>
                }
              >
                <input type="hidden" name="id" value={rem.id} />
                <input type="hidden" name="decision" value="approve" />
              </ConfirmForm>
              <ConfirmForm action={decideReminderAction} label="Reject" confirmMessage="Reject this reminder? It cannot be approved afterwards." className="btn-danger min-h-11">
                <input type="hidden" name="id" value={rem.id} />
                <input type="hidden" name="decision" value="reject" />
              </ConfirmForm>
            </div>
          </>
        )}

        {rem.status === "Pending" && !canDecide && (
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

        {canCancel && (
          <div className="mt-5 border-t border-line-soft pt-4">
            <ConfirmForm action={cancelReminderAction} confirmMessage="Cancel this reminder?" label="Cancel reminder" cancelLabel="Keep it" className="min-h-11 rounded-lg px-3 py-1 text-xs font-semibold text-bad transition hover:bg-bad/10">
              <input type="hidden" name="id" value={rem.id} />
            </ConfirmForm>
          </div>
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

        <section className="card p-6" aria-labelledby="pay-h">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 id="pay-h" className="display text-lg">Payments</h2>
            <Badge value={money.state} />
          </div>
          <p className="eyebrow">Outstanding</p>
          <p className={`figure mt-2 break-words text-3xl leading-none ${money.state === "Overdue" ? "!text-bad" : ""}`}>{formatINR(money.outstanding)}</p>
          <dl className="mt-3 divide-y divide-line-soft text-sm">
            <div className="flex justify-between gap-3 py-2.5"><dt className="text-muted">{money.monthly ? "Billed so far" : "Total"}</dt><dd className="text-strong">{formatINR(money.total)}</dd></div>
            <div className="flex justify-between gap-3 py-2.5"><dt className="text-muted">Received</dt><dd className="text-strong">{formatINR(money.received)}</dd></div>
            {money.nextAmount > 0 && (
              <div className="flex justify-between gap-3 py-2.5"><dt className="text-muted">Next due</dt><dd className="text-right text-strong">{formatINR(money.nextAmount)}{money.nextDue && <span className="block text-xs text-muted">{formatDate(money.nextDue)}</span>}</dd></div>
            )}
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

        <section className="card p-6" aria-labelledby="past-h">
          <h2 id="past-h" className="display mb-2 text-lg">Other reminders</h2>
          {history.length === 0 ? (
            <p className="text-sm text-muted">No other reminders for this client.</p>
          ) : (
            <ul className="divide-y divide-line-soft">
              {history.slice(0, 5).map((r) => (
                <li key={r.id}>
                  <Link href={`/reminders/${r.id}`} className="flex min-h-11 items-center justify-between gap-3 py-2.5 text-sm hover:text-accent-400">
                    <span className="min-w-0">
                      <span className="block text-strong">Due {formatDate(r.dueDate)}</span>
                      <span className="block text-xs text-muted">Requested {formatDateTime(r.createdAt)}</span>
                    </span>
                    <Badge value={r.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {history.length > 5 && (
            <Link href={`/reminders?q=${encodeURIComponent(client.id)}`} className="mt-2 inline-flex min-h-11 items-center text-xs font-semibold text-accent-400">View all {history.length + 1} reminders</Link>
          )}
        </section>
      </div>
      </div>
    </>
  );
}
