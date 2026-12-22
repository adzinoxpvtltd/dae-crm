import Link from "next/link";
import { notFound } from "next/navigation";
import { BellRing, ExternalLink, FileDown, Link2, Mail, Pencil, Phone, Plus, StickyNote } from "lucide-react";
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
      className={className}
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

  return (
    <>
      <ErrorBanner message={error} />

      <section className="card relative mb-6 overflow-hidden p-6 sm:p-8" aria-label="Client overview">
        <div aria-hidden className="sheen" />
        <div aria-hidden className="float-slow pointer-events-none absolute -right-20 -top-24 size-80 rounded-full bg-accent-500/25 blur-[90px]" />
        <div aria-hidden className="float-slow pointer-events-none absolute -bottom-28 left-1/4 size-72 rounded-full bg-violet/20 blur-[90px]" style={{ animationDelay: "-5s" }} />
        <div className="relative flex flex-wrap items-start justify-between gap-5">
          <div className="flex min-w-0 items-center gap-4 sm:gap-5">
            <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-[image:var(--brand-grad)] text-2xl font-extrabold text-white shadow-[0_14px_34px_-10px_rgb(76_99_255/0.9)] sm:size-20 sm:text-3xl">{client.name.slice(0, 1).toUpperCase()}</span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <StageBadge status={client.status} />
                {billable && <Badge value={s.state} />}
              </div>
              <h1 className="mt-2 truncate text-3xl font-extrabold tracking-tight text-strong sm:text-4xl">{client.name}</h1>
              <p className="mt-1 text-sm text-muted">{client.id}{client.business ? ` · ${client.business}` : ""}{` · ${serviceName(client.service)}`}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={`/api/invoice/client/${id}`} className="btn-ghost"><FileDown className="size-4" aria-hidden /> Due invoice PDF</a>
            <Link href={`/clients/${id}/edit`} className="btn-ghost"><Pencil className="size-4" aria-hidden /> Edit</Link>
            {billable && s.maxPayable > 0 && (
              <Link href={`/payments/new?clientId=${id}`} className="btn-primary"><Plus className="size-4" aria-hidden /> Add payment</Link>
            )}
          </div>
        </div>

        <div className="relative mt-8 grid gap-6 xl:grid-cols-[1.3fr_1fr]">
          <div>
            <div className="grid grid-cols-3 gap-3">
              {[
                { k: s.monthly ? "Billed so far" : "Total", v: formatINR(s.total), c: "text-strong", h: s.monthly ? `${formatINR(rate)} / month` : "" },
                { k: "Received", v: formatINR(s.received), c: "text-ok", h: "" },
                { k: "Outstanding", v: formatINR(s.outstanding), c: s.state === "Overdue" ? "text-bad" : "text-strong", h: "" },
              ].map((x) => (
                <div key={x.k} className="rounded-2xl border border-line-soft bg-ink-900/40 px-4 py-3.5 backdrop-blur">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">{x.k}</p>
                  <p className={`mt-1.5 text-lg font-extrabold tracking-tight sm:text-2xl ${x.c}`}><CountText text={x.v} /></p>
                  {x.h && <p className="mt-0.5 text-[11px] text-muted">{x.h}</p>}
                </div>
              ))}
            </div>
            <div className="mt-5">
              <div className="mb-2 flex justify-between text-xs font-semibold text-muted">
                <span>Paid</span><span className="text-strong"><CountText text={`${paidPct}%`} /></span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-ink-700/80 ring-1 ring-line-soft">
                <div className="h-full origin-left rounded-full bg-[image:var(--brand-grad)] shadow-[0_0_18px_rgb(76_99_255/0.8)]" style={{ width: `${paidPct}%`, animation: "grow-x 1.1s cubic-bezier(0.22,1,0.36,1) both" }} />
              </div>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
            <div className="rounded-2xl border border-line-soft bg-ink-900/40 px-4 py-3.5 backdrop-blur">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">Next due</p>
              <p className="mt-1.5 text-lg font-extrabold tracking-tight text-strong">{s.nextDue ? `${formatDate(s.nextDue)} · ${formatINR(s.nextAmount)}` : "Nothing due"}</p>
              {s.nextDue && <DueBadge date={s.nextDue} show={s.nextAmount > 0} />}
            </div>
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line-soft bg-ink-900/40 px-4 py-3.5 backdrop-blur">
              <a href={`tel:${client.mobile}`} className="inline-flex items-center gap-2 rounded-xl bg-ink-700/70 px-3 py-1.5 text-sm font-semibold text-strong ring-1 ring-line transition hover:ring-accent-500/50"><Phone className="size-3.5 text-accent-400" aria-hidden />{client.mobile}</a>
              {client.email && <span className="inline-flex items-center gap-2 truncate rounded-xl bg-ink-700/70 px-3 py-1.5 text-sm text-muted ring-1 ring-line"><Mail className="size-3.5" aria-hidden />{client.email}</span>}
            </div>
          </div>
        </div>
      </section>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <section className="card" aria-labelledby="details">
          <h2 id="details" className="mb-4 text-base font-bold tracking-tight text-strong">Details</h2>
          <dl className="grid grid-cols-[120px_1fr] gap-y-3 text-sm [&_dt]:text-[11px] [&_dt]:font-semibold [&_dt]:uppercase [&_dt]:tracking-[0.08em] [&_dt]:pt-0.5 [&_dd]:text-strong">
            <dt className="text-muted">Mobile</dt><dd>{client.mobile}</dd>
            <dt className="text-muted">WhatsApp</dt><dd>{client.whatsapp || client.mobile}</dd>
            <dt className="text-muted">Email</dt><dd>{client.email || "-"}</dd>
            <dt className="text-muted">Course / plan</dt><dd>{serviceName(client.service)}</dd>
            {client.gstin && (<><dt className="text-muted">GST number</dt><dd>{client.gstin}</dd></>)}
            <dt className="text-muted">Setup</dt><dd>{formatDateTime(client.setupAt)}</dd>
            <dt className="text-muted">Billing</dt>
            <dd>{s.monthly ? `Monthly, ${formatINR(rate)} on day ${Number(client.dueDate.slice(8, 10))} of each month` : "One-time"}</dd>
            <dt className="text-muted">Next due date</dt>
            <dd className="font-medium text-accent-400">
              {s.nextDue ? <>{formatDate(s.nextDue)} · {formatINR(s.nextAmount)}<DueBadge date={s.nextDue} show={s.nextAmount > 0} /></> : "Nothing due"}
            </dd>
            {s.monthly && (<><dt className="text-muted">First due date</dt><dd>{formatDate(client.dueDate)}</dd></>)}
            {client.closedOn && (<><dt className="text-muted">Closed on</dt><dd>{formatDate(client.closedOn)}</dd></>)}
            <dt className="text-muted">Assigned to</dt><dd>{nameOf.get(client.assignedTo) ?? "-"}</dd>
            <dt className="text-muted">Created by</dt><dd>{nameOf.get(client.createdBy) ?? "-"} on {formatDateTime(client.createdAt)}</dd>
            <dt className="text-muted">Notes</dt><dd className="whitespace-pre-wrap">{client.notes || "-"}</dd>
          </dl>

          {manager && (
            <div className="mt-5 flex flex-wrap gap-2 border-t border-line-soft pt-4">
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
                className={client.status !== "archived" ? "btn-danger" : "btn-ghost"}
              >
                <input type="hidden" name="id" value={id} />
                <input type="hidden" name="archive" value={client.status !== "archived" ? "1" : "0"} />
              </ConfirmForm>
              <ConfirmForm
                action={deleteClientAction}
                confirmMessage="This permanently deletes the client with its notes, links, reminders and voided payments. It cannot be undone. A client that still has valid payments cannot be deleted: void them first, or archive the client instead."
                label="Delete client"
                confirmLabel="Delete forever"
                className="btn-danger"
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
          )}
        </section>

        <section className="card scroll-mt-24" aria-labelledby="remind">
          <h2 id="remind" className="mb-4 flex items-center gap-2 text-base font-bold tracking-tight text-strong">
            <BellRing className="size-4 text-accent-400" aria-hidden /> {user.role === "owner" ? "WhatsApp payment reminder" : "Request payment reminder"}
          </h2>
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
        </section>
      </div>

      {s.monthly && (
        <section className="card mb-6" aria-labelledby="rates">
          <h2 id="rates" className="mb-4 text-base font-bold tracking-tight text-strong">Monthly amount</h2>
          <div className="grid gap-6 lg:grid-cols-2">
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted">History</p>
              <ul className="divide-y divide-line-soft text-sm">
                {rateRows.map((r, i) => (
                  <li key={r.from} className="flex items-center justify-between py-2">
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
        </section>
      )}

      <h2 className="mb-3 text-base font-bold tracking-tight text-strong">Payment history</h2>
      {payments.length === 0 ? (
        <div className="card mb-6"><Empty title="No payments yet" /></div>
      ) : (
        <div className="mb-6">
          <TableWrap>
            <thead><tr>
              <th className="th">Date & time</th><th className="th">Amount</th><th className="th">Method</th>
              <th className="th">UPI name / ID</th><th className="th">Status</th><th className="th">Receipt</th>
              {manager && <th className="th"></th>}
            </tr></thead>
            <tbody className="divide-y divide-line-soft">
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="td">{formatDateTime(p.paidAt)}</td>
                  <td className={`td text-base font-extrabold tracking-tight ${p.status === "valid" ? "text-ok" : "text-muted line-through"}`}>{formatINR(p.amount)}</td>
                  <td className="td"><span className="rounded-md border border-line bg-ink-700/60 px-1.5 py-0.5 text-[11px] font-semibold text-muted">{p.method}</span></td>
                  <td className="td">{p.upiName ? `${p.upiName}${p.upiId ? ` · ${p.upiId}` : ""}` : "-"}</td>
                  <td className="td"><Badge value={p.status} />{p.editedAt && <span className="ml-2 text-xs text-muted">edited</span>}</td>
                  <td className="td"><Link href={`/payments/${p.id}/receipt`} className="rounded-lg px-2 py-1 text-xs font-semibold text-accent-400 transition hover:bg-accent-500/15">{p.id}</Link></td>
                  {manager && (
                    <td className="td">
                      {p.status === "valid" && <Link href={`/payments/${p.id}/edit`} className="rounded-lg px-2 py-1 text-xs font-semibold text-accent-400 transition hover:bg-accent-500/15">Edit</Link>}
                      {p.status === "void" && (
                        <ConfirmForm action={unvoidPaymentAction} confirmMessage="Make this payment count again?" label="Restore" confirmLabel="Restore payment" className="text-ok hover:underline">
                          <input type="hidden" name="id" value={p.id} />
                        </ConfirmForm>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </TableWrap>
        </div>
      )}

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="notes">
          <h2 id="notes" className="mb-3 flex items-center gap-2 text-base font-bold tracking-tight text-strong"><StickyNote className="size-4 text-accent-400" aria-hidden /> Notes and follow-ups</h2>
          <div className="card">
            <ActionForm action={addNoteAction} submitLabel="Add note">
              <input type="hidden" name="clientId" value={id} />
              <Field label="Note" htmlFor="text"><textarea id="text" name="text" rows={2} maxLength={1000} required placeholder="Call summary, what the client said..." className="input" /></Field>
              <Field label="Next follow-up date (optional)" htmlFor="followUpOn"><input id="followUpOn" name="followUpOn" type="date" className="input" /></Field>
            </ActionForm>
            {notes.length > 0 && (
              <ul className="mt-5 divide-y divide-line-soft border-t border-line-soft">
                {notes.map((n) => (
                  <li key={n.id} className="py-3 text-sm">
                    <p className="whitespace-pre-wrap text-strong">{n.text}</p>
                    <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                      <span>{nameOf.get(n.createdBy) ?? "-"} · {formatDateTime(n.createdAt)}</span>
                      {n.followUpOn && !n.done && (
                        <span className="flex items-center gap-3">
                          <span>Follow-up {formatDate(n.followUpOn)}<DueBadge date={n.followUpOn} /></span>
                          <ConfirmForm action={resolveNoteAction} confirmMessage="Mark this follow-up as done?" label="Done" confirmLabel="Mark done" className="text-accent-400 hover:underline">
                            <input type="hidden" name="id" value={n.id} />
                          </ConfirmForm>
                        </span>
                      )}
                      {n.followUpOn && n.done && <span className="text-ok">Follow-up done</span>}
                    </div>
                    {(manager || n.createdBy === user.id) && (
                      <div className="mt-2 flex flex-wrap items-start gap-x-4 gap-y-2 text-xs">
                        <details className="min-w-0 flex-1">
                          <summary className="cursor-pointer text-accent-400 hover:underline">Edit</summary>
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
                        <ConfirmForm action={deleteNoteAction} confirmMessage="Delete this note? It cannot be brought back." label="Delete" confirmLabel="Delete note" className="text-bad hover:underline">
                          <input type="hidden" name="id" value={n.id} />
                        </ConfirmForm>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section aria-labelledby="links">
          <h2 id="links" className="mb-3 flex items-center gap-2 text-base font-bold tracking-tight text-strong"><Link2 className="size-4 text-accent-400" aria-hidden /> Documents and links</h2>
          <div className="card">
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
                      <a href={l.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-w-0 items-center gap-1.5 font-medium text-strong hover:text-accent-400">
                        <ExternalLink className="size-3.5 shrink-0" aria-hidden /><span className="truncate">{l.text}</span>
                      </a>
                      {(manager || l.createdBy === user.id) && (
                        <ConfirmForm action={deleteNoteAction} confirmMessage="Delete this link from the client?" label="Delete" confirmLabel="Delete link" className="text-bad hover:underline">
                          <input type="hidden" name="id" value={l.id} />
                        </ConfirmForm>
                      )}
                    </div>
                    {(manager || l.createdBy === user.id) && (
                      <details className="mt-1.5 text-xs">
                        <summary className="cursor-pointer text-accent-400 hover:underline">Edit</summary>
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
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section>
          <h2 className="mb-3 text-base font-bold tracking-tight text-strong">Reminder history</h2>
          <div className="card">
            {reminders.length === 0 ? <Empty title="No reminders yet" /> : (
              <ul className="divide-y divide-line-soft">
                {reminders.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <span>{formatDateTime(r.createdAt)}<span className="text-muted"> · by {nameOf.get(r.requestedBy) ?? "-"}</span></span>
                    <Badge value={r.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
        <section>
          <h2 className="mb-3 text-base font-bold tracking-tight text-strong">Activity</h2>
          <div className="card">
            {activity.length === 0 ? <Empty title="No activity yet" /> : (
              <ul className="divide-y divide-line-soft">
                {activity.map((a) => (
                  <li key={a.id} className="py-2.5 text-sm">
                    <span className="font-medium text-strong">{a.action}</span>
                    <span className="text-muted"> · {a.userName} · {formatDateTime(a.at)}</span>
                    {a.detail && <span className="block text-xs text-muted">{a.detail}</span>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
