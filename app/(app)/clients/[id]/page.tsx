import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink, FileDown, Mail, Pencil, Phone, Plus } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { getClient, listAudit, listNotes, listPayments, listReminders, listUsers } from "@/lib/db";
import { nextBillingDate, rateFor, summarizeClient } from "@/lib/finance";
import { canViewClient, isManager } from "@/lib/permissions";
import { defaultReminderMessage, formatDate, formatDateTime, formatINR, serviceName, todayIST } from "@/lib/utils";
import { CountText } from "@/components/Motion";
import { ActionForm } from "@/components/ActionForm";
import { ConfirmForm } from "@/components/ConfirmForm";
import { Badge, DueBadge, Empty, ErrorBanner, Field, TableWrap } from "@/components/ui";
import { SectionNav } from "@/components/clients/SectionNav";
import { requestReminderAction } from "../../reminders/actions";
import { unvoidPaymentAction } from "../../payments/actions";
import {
  addLinkAction, addNoteAction, changeRateAction, deleteNoteAction, editLinkAction, editNoteAction, resolveNoteAction,
  deleteClientAction, setClientArchivedAction, setStageAction,
} from "../actions";

const STAGE_STYLE: Record<string, string> = {
  lead: "border-info/40 bg-info/10 text-info",
  active: "border-ok/40 bg-ok/10 text-ok",
  paused: "border-warn/40 bg-warn/10 text-warn",
  closed: "border-line bg-ink-700/60 text-muted",
  archived: "border-line bg-ink-700/60 text-muted",
};

function StageBadge({ status }: { status: string }) {
  return <span className={`badge capitalize ${STAGE_STYLE[status] ?? STAGE_STYLE.closed}`}>{status}</span>;
}

function StageButton({ id, op, label, message, date, dateLabel = "Effective date", dateDefault, className = "btn-ghost" }: {
  id: string; op: string; label: string; message: string; date: boolean; dateLabel?: string; dateDefault?: string; className?: string;
}) {
  return (
    <ConfirmForm
      action={setStageAction}
      confirmMessage={message}
      label={label}
      confirmLabel={label}
      className={`${className} max-sm:min-h-11`}
      dialogFields={date ? (
        <>
          <label htmlFor={`d-${op}`} className="label">{dateLabel}</label>
          <input id={`d-${op}`} name="date" type="date" defaultValue={dateDefault ?? todayIST()} required className="input" />
        </>
      ) : undefined}
    >
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="op" value={op} />
    </ConfirmForm>
  );
}

export default async function ClientProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;
  const user = await requireUser();
  // One batch: everything this page needs is requested at the same moment.
  const [client, allPayments, allReminders, users, log, allNotes, settings] = await Promise.all([
    getClient(id), listPayments(), listReminders(), listUsers(), listAudit(), listNotes(), getSettings(),
  ]);
  if (!client || !canViewClient(user, client)) notFound();
  const payments = allPayments.filter((p) => p.clientId === id).sort((a, b) => b.paidAt.localeCompare(a.paidAt));
  const reminders = allReminders.filter((r) => r.clientId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const activity = log.filter((l) => l.entityId === id || l.detail.includes(id)).slice(0, 15);
  const notes = allNotes.filter((n) => n.clientId === id && n.kind === "note").sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const links = allNotes.filter((n) => n.clientId === id && n.kind === "link" && !n.done);
  const s = summarizeClient(client, payments);
  const nameOf = new Map(users.map((u) => [u.id, u.name]));
  const manager = isManager(user);
  const today = todayIST();
  const rate = rateFor(client, today);
  const latest = payments.find((p) => p.status === "valid"); // newest first
  const paidPct = s.total > 0 ? Math.min(100, Math.round((s.received / s.total) * 100)) : 0;
  const billable = client.status !== "archived" && client.status !== "lead";

  const defaultMessage = defaultReminderMessage({
    clientName: client.name,
    outstanding: s.nextAmount,
    dueDate: s.nextDue,
    business: settings.businessName,
    upiId: settings.businessUpiId,
  });

  const rateRows = (client.rateHistory.length ? client.rateHistory : [{ from: client.dueDate, amount: client.monthlyAmount }])
    .slice()
    .sort((a, b) => a.from.localeCompare(b.from));

  const details: [string, React.ReactNode][] = [
    ["Mobile", client.mobile],
    ["WhatsApp", client.whatsapp || client.mobile],
    ["Email", client.email || "-"],
    ["Course / plan", serviceName(client.service)],
    ...(client.gstin ? [["GST number", client.gstin] as [string, React.ReactNode]] : []),
    ["Setup", formatDateTime(client.setupAt)],
    ["Billing", s.monthly ? `Monthly, ${formatINR(rate)} on day ${Number(client.dueDate.slice(8, 10))} of each month` : "One-time"],
    ["Next due date", s.nextDue ? <>{formatDate(s.nextDue)} · {formatINR(s.nextAmount)}<DueBadge date={s.nextDue} show={s.nextAmount > 0} /></> : "Nothing due"],
    ...(s.monthly ? [["First due date", formatDate(client.dueDate)] as [string, React.ReactNode]] : []),
    ...(client.closedOn ? [["Closed on", formatDate(client.closedOn)] as [string, React.ReactNode]] : []),
    ["Assigned to", nameOf.get(client.assignedTo) ?? "-"],
    ["Created by", `${nameOf.get(client.createdBy) ?? "-"} on ${formatDateTime(client.createdAt)}`],
  ];
  const hasSide = s.monthly || manager;
  const textAction = "inline-flex min-h-11 items-center sm:min-h-0";
  const rowLink = "inline-flex min-h-11 items-center rounded-lg px-2 text-xs font-semibold text-accent-400 transition hover:bg-ink-700 sm:min-h-8";

  return (
    <>
      <ErrorBanner message={error} />

      <header className="mb-6 flex flex-wrap items-start justify-between gap-5">
        <div className="flex min-w-0 items-start gap-4">
          <span aria-hidden className="avatar size-14 !text-xl sm:size-16 sm:!text-2xl">{client.name.slice(0, 1).toUpperCase()}</span>
          <div className="min-w-0">
            <h1 className="display break-words text-3xl leading-tight sm:text-4xl">{client.name}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <StageBadge status={client.status} />
              {billable && <Badge value={s.state} />}
            </div>
            <p className="mt-2 break-words text-sm text-muted">{client.id}{client.business ? ` · ${client.business}` : ""}{` · ${serviceName(client.service)}`}</p>
            <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-5 text-sm">
              <a href={`tel:${client.mobile}`} className="inline-flex min-h-11 items-center gap-2 font-semibold text-strong hover:text-accent-400 sm:min-h-8"><Phone className="size-3.5 text-muted" aria-hidden />{client.mobile}</a>
              {client.email && <span className="inline-flex min-w-0 items-center gap-2 text-muted"><Mail className="size-3.5 shrink-0" aria-hidden /><span className="truncate">{client.email}</span></span>}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {billable && s.maxPayable > 0 && (
            <Link href={`/payments/new?clientId=${id}`} className="btn-primary max-sm:min-h-11"><Plus className="size-4" aria-hidden /> Add payment</Link>
          )}
          <a href={`/api/invoice/client/${id}`} className="btn-ghost max-sm:min-h-11"><FileDown className="size-4" aria-hidden /> Due invoice PDF</a>
          <Link href={`/clients/${id}/edit`} className="btn-ghost max-sm:min-h-11"><Pencil className="size-4" aria-hidden /> Edit</Link>
        </div>
      </header>

      <section aria-label="Client overview" className="stat-strip mb-6 grid-cols-2 lg:grid-cols-3">
        {[
          { k: "Monthly billing", v: s.monthly ? formatINR(rate) : "One-time", c: "", h: !s.monthly ? "Not a monthly plan" : client.status === "active" ? "per month" : `plan rate, not billing now (${client.status})` },
          { k: "Total billed", v: formatINR(s.total), c: "", h: "" },
          { k: "Received", v: formatINR(s.received), c: "!text-ok", h: "" },
          { k: "Outstanding", v: formatINR(s.outstanding), c: s.state === "Overdue" ? "!text-bad" : "", h: "" },
        ].map((x) => (
          <div key={x.k} className="min-w-0 p-4 sm:p-6">
            <p className="text-xs font-semibold text-muted">{x.k}</p>
            <p className={`figure mt-3 break-words text-2xl leading-none sm:text-3xl ${x.c}`}><CountText text={x.v} /></p>
            {x.h && <p className="mt-2 text-xs text-muted">{x.h}</p>}
          </div>
        ))}
        <div className="min-w-0 p-4 sm:p-6">
          <p className="text-xs font-semibold text-muted">Latest payment</p>
          <p className="figure mt-3 break-words text-2xl leading-none sm:text-3xl">{latest ? formatINR(latest.amount) : "None yet"}</p>
          {latest && (
            <Link href={`/payments/${latest.id}/receipt`} className="mt-1 inline-flex min-h-11 items-center text-xs text-muted hover:text-accent-400 sm:min-h-8">
              {formatDate(latest.paidAt)} · Receipt
            </Link>
          )}
        </div>
        <div className="min-w-0 p-4 sm:p-6">
          <p className="eyebrow">Next due</p>
          <p className="figure mt-3 break-words text-2xl leading-none sm:text-3xl">{s.nextDue ? formatINR(s.nextAmount) : "Nothing due"}</p>
          {s.nextDue && (
            <div className="mt-2 text-xs text-muted">{formatDate(s.nextDue)}<DueBadge date={s.nextDue} show={s.nextAmount > 0} /></div>
          )}
        </div>
        <div className="col-span-full px-4 py-4 sm:px-6">
          <div className="mb-2 flex justify-between gap-3 text-xs text-muted">
            <span>Paid</span><span className="font-bold text-accent-400">{paidPct}%</span>
          </div>
          <div className="meter" role="img" aria-label={`${paidPct}% paid`}><span style={{ width: `${paidPct}%` }} /></div>
        </div>
      </section>

      <SectionNav
        label="Client sections"
        items={[
          { href: "#overview", label: "Overview" },
          { href: "#payments", label: "Payments" },
          { href: "#remind", label: "Reminder" },
          { href: "#notes-links", label: "Notes and links" },
          { href: "#activity", label: "Activity" },
        ]}
      />

      <section id="overview" aria-labelledby="overview-h" className="mb-10 scroll-mt-32">
        <h2 id="overview-h" className="display mb-4 text-xl">Overview</h2>
        <div className={`grid items-start gap-4 ${hasSide ? "lg:grid-cols-[1.4fr_1fr]" : ""}`}>
          <div className="card min-w-0 p-6">
            <h3 id="details" className="display mb-3 text-lg">Details</h3>
            <dl className="grid gap-x-6 text-sm sm:grid-cols-2">
              {details.map(([k, v]) => (
                <div key={k} className="min-w-0 border-t border-line-soft py-3">
                  <dt className="text-xs text-muted">{k}</dt>
                  <dd className="mt-1 break-words text-strong">{v}</dd>
                </div>
              ))}
              <div className="min-w-0 border-t border-line-soft pt-3 sm:col-span-2">
                <dt className="text-xs text-muted">Notes</dt>
                <dd className="mt-1 whitespace-pre-wrap break-words text-strong">{client.notes || "-"}</dd>
              </div>
            </dl>
          </div>

          {hasSide && (
            <div className="grid min-w-0 gap-4">
              {s.monthly && (
                <div className="card min-w-0 p-6">
                  <h3 id="rates" className="display mb-3 text-lg">Monthly amount</h3>
                  <div className="space-y-5">
                    <div>
                      <p className="mb-1 text-xs font-semibold text-muted">History</p>
                      <ul className="divide-y divide-line-soft text-sm">
                        {rateRows.map((r, i) => (
                          <li key={r.from} className="flex items-center justify-between gap-3 py-2">
                            <span>{i === 0 ? "From the start" : `From ${formatDate(r.from)}`}</span>
                            <span className="font-semibold text-strong">{formatINR(r.amount)}<span className="font-normal text-muted"> / month</span></span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    {manager ? (
                      <ActionForm action={changeRateAction.bind(null, id)} submitLabel="Change amount">
                        <div className="grid gap-4 sm:grid-cols-2">
                          <Field label="New monthly amount (INR)" htmlFor="amount">
                            <input id="amount" name="amount" type="number" min="1" step="0.01" required className="input" />
                          </Field>
                          <Field label="Applies from (due date)" htmlFor="from" hint={s.nextDue ? `On or after ${formatDate(s.nextDue)}` : undefined}>
                            <input id="from" name="from" type="date" required defaultValue={s.nextDue || today} min={s.nextDue || undefined} className="input" />
                          </Field>
                        </div>
                        <p className="text-xs text-muted">Months that are already paid keep their old amount. The new amount applies to every month due on or after this date.</p>
                      </ActionForm>
                    ) : (
                      <p className="text-sm text-muted">Only an admin or the owner can change the monthly amount.</p>
                    )}
                  </div>
                </div>
              )}
              {manager && (
                <div className="card min-w-0 p-6">
                  <h3 className="display mb-4 text-lg">Manage client</h3>
                  <div className="flex flex-wrap gap-2">
                    {client.status === "lead" && <StageButton id={id} op="activate" label="Activate lead" date dateLabel="First due date" dateDefault={nextBillingDate(client.dueDate, today)} message="Billing starts from the date you choose. Nothing before it is billed." className="btn-primary" />}
                    {client.status === "active" && <StageButton id={id} op="pause" label="Pause billing" date message="No new months are billed while paused. Earlier dues stay." />}
                    {client.status === "paused" && <StageButton id={id} op="resume" label="Resume billing" date message="Billing starts again from the date you choose." className="btn-primary" />}
                    {(client.status === "active" || client.status === "paused") && (
                      <StageButton id={id} op="close" label="Close client" date message="No months are billed after this date. Pending dues stay." className="btn-danger" />
                    )}
                    {client.status === "closed" && <StageButton id={id} op="reopen" label="Reopen client" date={false} message="Billing starts again from the next due month. The months while the client was closed are not billed." className="btn-primary" />}
                    <ConfirmForm
                      action={setClientArchivedAction}
                      confirmMessage={client.status !== "archived" ? "Archive this client? Payment history is kept." : "Restore this client?"}
                      label={client.status !== "archived" ? "Archive" : "Restore client"}
                      className={client.status !== "archived" ? "btn-danger max-sm:min-h-11" : "btn-ghost max-sm:min-h-11"}
                    >
                      <input type="hidden" name="id" value={id} />
                      <input type="hidden" name="archive" value={client.status !== "archived" ? "1" : "0"} />
                    </ConfirmForm>
                    <ConfirmForm
                      action={deleteClientAction}
                      confirmMessage="This permanently deletes the client with its notes, links, reminders and voided payments. It cannot be undone. A client that still has valid payments cannot be deleted: void them first, or archive the client instead."
                      label="Delete client"
                      confirmLabel="Delete forever"
                      className="btn-danger max-sm:min-h-11"
                      dialogFields={
                        <>
                          <label htmlFor="delete-confirm" className="label">Type the client's name to confirm</label>
                          <input id="delete-confirm" name="confirm" required autoComplete="off" placeholder={client.name} className="input" />
                        </>
                      }
                    >
                      <input type="hidden" name="id" value={id} />
                    </ConfirmForm>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      <section id="payments" aria-labelledby="payments-h" className="mb-10 scroll-mt-32">
        <h2 id="payments-h" className="display mb-4 text-xl">Payment history</h2>
        {payments.length === 0 ? (
          <div className="card"><Empty title="No payments yet" /></div>
        ) : (
          <TableWrap>
            <thead><tr>
              <th className="th">Date & time</th><th className="th">Amount</th><th className="th">Method</th>
              <th className="th">UPI name / ID</th><th className="th">Status</th><th className="th">Receipt</th>
              {manager && <th className="th"><span className="sr-only">Actions</span></th>}
            </tr></thead>
            <tbody className="divide-y divide-line-soft">
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="td">{formatDateTime(p.paidAt)}</td>
                  <td className={`td figure !text-lg ${p.status === "valid" ? "!text-ok" : "!text-muted line-through"}`}>{formatINR(p.amount)}</td>
                  <td className="td"><span className="text-muted">{p.method}</span></td>
                  <td className="td">{p.upiName ? `${p.upiName}${p.upiId ? ` · ${p.upiId}` : ""}` : "-"}</td>
                  <td className="td"><Badge value={p.status} />{p.editedAt && <span className="ml-2 text-xs text-muted">edited</span>}</td>
                  <td className="td"><Link href={`/payments/${p.id}/receipt`} className={rowLink}>{p.id}</Link></td>
                  {manager && (
                    <td className="td">
                      {p.status === "valid" && <Link href={`/payments/${p.id}/edit`} className={rowLink}>Edit</Link>}
                      {p.status === "void" && (
                        <ConfirmForm action={unvoidPaymentAction} confirmMessage="Make this payment count again?" label="Restore" confirmLabel="Restore payment" className={`${textAction} text-ok hover:underline`}>
                          <input type="hidden" name="id" value={p.id} />
                        </ConfirmForm>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
      </section>

      <section aria-labelledby="remind" className="mb-10">
        <h2 id="remind" className="display mb-4 scroll-mt-32 text-xl">
          {user.role === "owner" ? "WhatsApp payment reminder" : "Request payment reminder"}
        </h2>
        <div className="grid items-start gap-4 lg:grid-cols-[1.4fr_1fr]">
          <div className="card min-w-0 p-6">
            {s.nextAmount > 0 && billable ? (
              <ActionForm action={requestReminderAction} submitLabel={user.role === "owner" ? "Continue to WhatsApp" : "Send for approval"}>
                <input type="hidden" name="clientId" value={id} />
                <div>
                  <label htmlFor="message" className="label">Message</label>
                  <textarea id="message" name="message" rows={8} maxLength={1000} required defaultValue={defaultMessage} className="input" />
                </div>
                <p className="text-xs text-muted">{user.role === "owner" ? "Next screen opens WhatsApp. You press Send there yourself." : "An admin or the owner must approve before the WhatsApp message can be opened."}</p>
              </ActionForm>
            ) : (
              <p className="text-sm text-muted">No pending payment, so no reminder is needed.</p>
            )}
          </div>
          <div className="card min-w-0 p-6">
            <h3 className="display mb-2 text-lg">Reminder history</h3>
            {reminders.length === 0 ? <Empty title="No reminders yet" /> : (
              <ul className="divide-y divide-line-soft">
                {reminders.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <span className="min-w-0">{formatDateTime(r.createdAt)}<span className="text-muted"> · by {nameOf.get(r.requestedBy) ?? "-"}</span></span>
                    <Badge value={r.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      <section id="notes-links" aria-labelledby="notes-links-h" className="mb-10 scroll-mt-32">
        <h2 id="notes-links-h" className="display mb-4 text-xl">Notes and links</h2>
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <div className="card min-w-0 p-6">
            <h3 id="notes" className="display mb-4 text-lg">Notes and follow-ups</h3>
            <ActionForm action={addNoteAction} submitLabel="Add note">
              <input type="hidden" name="clientId" value={id} />
              <Field label="Note" htmlFor="text"><textarea id="text" name="text" rows={2} maxLength={1000} required placeholder="Call summary, what the client said..." className="input" /></Field>
              <Field label="Next follow-up date (optional)" htmlFor="followUpOn"><input id="followUpOn" name="followUpOn" type="date" className="input" /></Field>
            </ActionForm>
            {notes.length > 0 && (
              <ul className="mt-5 divide-y divide-line-soft border-t border-line-soft">
                {notes.map((n) => (
                  <li key={n.id} className="py-3 text-sm">
                    <p className="whitespace-pre-wrap break-words text-strong">{n.text}</p>
                    <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                      <span>{nameOf.get(n.createdBy) ?? "-"} · {formatDateTime(n.createdAt)}</span>
                      {n.followUpOn && !n.done && (
                        <span className="flex items-center gap-3">
                          <span>Follow-up {formatDate(n.followUpOn)}<DueBadge date={n.followUpOn} /></span>
                          <ConfirmForm action={resolveNoteAction} confirmMessage="Mark this follow-up as done?" label="Done" confirmLabel="Mark done" className={`${textAction} text-accent-400 hover:underline`}>
                            <input type="hidden" name="id" value={n.id} />
                          </ConfirmForm>
                        </span>
                      )}
                      {n.followUpOn && n.done && <span className="text-ok">Follow-up done</span>}
                    </div>
                    {(manager || n.createdBy === user.id) && (
                      <div className="mt-2 flex flex-wrap items-start gap-x-4 gap-y-2 text-xs">
                        <details className="min-w-0 flex-1">
                          <summary className="cursor-pointer py-3 text-accent-400 hover:underline sm:py-0">Edit</summary>
                          <div className="mt-2 rounded-xl border border-line p-3">
                            <ActionForm action={editNoteAction.bind(null, n.id)} submitLabel="Save note">
                              <div>
                                <label htmlFor={`note-text-${n.id}`} className="label">Note</label>
                                <textarea id={`note-text-${n.id}`} name="text" rows={3} maxLength={1000} required defaultValue={n.text} className="input" />
                              </div>
                              <div>
                                <label htmlFor={`note-fu-${n.id}`} className="label">Follow-up date</label>
                                <input id={`note-fu-${n.id}`} name="followUpOn" type="date" defaultValue={n.followUpOn} className="input" />
                              </div>
                            </ActionForm>
                          </div>
                        </details>
                        <ConfirmForm action={deleteNoteAction} confirmMessage="Delete this note? It cannot be brought back." label="Delete" confirmLabel="Delete note" className={`${textAction} text-bad hover:underline`}>
                          <input type="hidden" name="id" value={n.id} />
                        </ConfirmForm>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="card min-w-0 p-6">
            <h3 id="links" className="display mb-4 text-lg">Documents and links</h3>
            <ActionForm action={addLinkAction} submitLabel="Add link">
              <input type="hidden" name="clientId" value={id} />
              <Field label="Title" htmlFor="link-title"><input id="link-title" name="text" maxLength={120} required placeholder="Agreement, creatives folder..." className="input" /></Field>
              <Field label="Link" htmlFor="link-url" hint="Google Drive, Docs, Canva or any web link"><input id="link-url" name="url" type="url" required placeholder="https://" className="input" /></Field>
            </ActionForm>
            {links.length > 0 && (
              <ul className="mt-5 divide-y divide-line-soft border-t border-line-soft">
                {links.map((l) => (
                  <li key={l.id} className="py-2.5 text-sm">
                    <div className="flex items-center justify-between gap-3">
                      <a href={l.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 min-w-0 items-center gap-1.5 font-medium text-strong hover:text-accent-400">
                        <ExternalLink className="size-3.5 shrink-0" aria-hidden /><span className="truncate">{l.text}</span>
                      </a>
                      {(manager || l.createdBy === user.id) && (
                        <ConfirmForm action={deleteNoteAction} confirmMessage="Delete this link from the client?" label="Delete" confirmLabel="Delete link" className={`${textAction} text-bad hover:underline`}>
                          <input type="hidden" name="id" value={l.id} />
                        </ConfirmForm>
                      )}
                    </div>
                    {(manager || l.createdBy === user.id) && (
                      <details className="mt-1.5 text-xs">
                        <summary className="cursor-pointer py-3 text-accent-400 hover:underline sm:py-0">Edit</summary>
                        <div className="mt-2 rounded-xl border border-line p-3">
                          <ActionForm action={editLinkAction.bind(null, l.id)} submitLabel="Save link">
                            <div>
                              <label htmlFor={`link-title-${l.id}`} className="label">Title</label>
                              <input id={`link-title-${l.id}`} name="text" maxLength={120} required defaultValue={l.text} className="input" />
                            </div>
                            <div>
                              <label htmlFor={`link-url-${l.id}`} className="label">Link</label>
                              <input id={`link-url-${l.id}`} name="url" type="url" required defaultValue={l.url} className="input" />
                            </div>
                          </ActionForm>
                        </div>
                      </details>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      <section id="activity" aria-labelledby="activity-h" className="scroll-mt-32">
        <h2 id="activity-h" className="display mb-4 text-xl">Activity</h2>
        <div className="card p-6">
          {activity.length === 0 ? <Empty title="No activity yet" /> : (
            <ol className="relative space-y-4 border-l border-line-soft pl-4">
              {activity.map((a) => (
                <li key={a.id} className="relative min-w-0 text-sm">
                  <span aria-hidden className="absolute -left-[19px] top-1.5 size-1.5 rounded-full bg-accent-400" />
                  <p className="font-semibold text-strong">{a.action}</p>
                  <p className="text-xs text-muted">{a.userName} · {formatDateTime(a.at)}</p>
                  {a.detail && <p className="break-words text-xs text-muted">{a.detail}</p>}
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>
    </>
  );
}
