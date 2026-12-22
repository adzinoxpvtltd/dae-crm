import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { listClients, listReminders, listUsers } from "@/lib/db";
import { canApproveReminder, canViewClient, isManager } from "@/lib/permissions";
import { formatDate, formatDateTime, todayIST } from "@/lib/utils";
import { ConfirmForm } from "@/components/ConfirmForm";
import { Badge, DueBadge, Empty, ErrorBanner, PageHeader, Pagination, paginate } from "@/components/ui";
import { cancelReminderAction } from "./actions";

export const metadata = { title: "Reminders" };

type Search = { status?: string; page?: string; error?: string };
const STATUSES = ["Pending", "Approved", "Sent", "Rejected", "Cancelled"];
const HINTS: Record<string, string> = {
  Pending: "Waiting approval", Approved: "Ready to send", Sent: "Marked as sent", Rejected: "Not approved", Cancelled: "Withdrawn",
};
const isOpen = (status: string) => status === "Pending" || status === "Approved";

export default async function RemindersPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const user = await requireUser();
  const [reminders, clients, users] = await Promise.all([listReminders(), listClients(), listUsers()]);
  const visible = new Set(clients.filter((c) => canViewClient(user, c)).map((c) => c.id));
  const nameOf = new Map(users.map((u) => [u.id, u.name]));

  const today = todayIST();
  const mine = reminders.filter((r) => visible.has(r.clientId));
  const count = (st: string) => mine.filter((r) => r.status === st).length;
  // Open follow-ups first, earliest due date (most overdue) at the top; history after, newest first.
  const rows = mine
    .filter((r) => !sp.status || r.status === sp.status)
    .sort((a, b) => {
      const open = Number(isOpen(b.status)) - Number(isOpen(a.status));
      if (open) return open;
      const due = isOpen(a.status) ? (a.dueDate || "9999").localeCompare(b.dueDate || "9999") : 0;
      return due || b.createdAt.localeCompare(a.createdAt);
    });
  const p = paginate(rows, Number(sp.page) || 1);
  const openRows = p.rows.filter((r) => isOpen(r.status));
  const historyRows = p.rows.filter((r) => !isOpen(r.status));

  const rowActions = (r: (typeof rows)[number]) => (
    <div className="flex flex-wrap items-center gap-2">
                    {r.status === "Pending" && isManager(user) && canApproveReminder(user, r.requestedBy) && (
                      <Link href={`/reminders/${r.id}`} className="btn-primary min-h-11 px-3 py-1 md:min-h-9">Review</Link>
                    )}
                    {r.status === "Pending" && isManager(user) && !canApproveReminder(user, r.requestedBy) && (
                      <span className="text-xs text-muted">Waiting for another approver</span>
                    )}
                    {r.status === "Approved" && (
                      <Link href={`/reminders/${r.id}`} className="btn-primary min-h-11 px-3 py-1 md:min-h-9">Open WhatsApp</Link>
                    )}
                    {(r.status === "Pending" || r.status === "Approved") && (isManager(user) || r.requestedBy === user.id) && (
                      <ConfirmForm action={cancelReminderAction} confirmMessage="Cancel this reminder?" label="Cancel reminder" cancelLabel="Keep it" className="min-h-11 rounded-lg px-3 py-1 text-xs font-semibold text-bad transition hover:bg-bad/10 md:min-h-9">
                        <input type="hidden" name="id" value={r.id} />
                      </ConfirmForm>
                    )}
    </div>
  );

  const client = (r: (typeof rows)[number]) => (
    <div className="min-w-0">
      <Link href={`/clients/${r.clientId}`} className="block truncate font-semibold text-strong hover:text-accent-400">{r.clientName}</Link>
      <p className="truncate text-xs text-muted">{r.mobile}</p>
    </div>
  );

  const trail = (r: (typeof rows)[number]) => (
    <div className="min-w-0 text-xs text-muted">
      <p>Requested by {nameOf.get(r.requestedBy) ?? "-"} · {formatDateTime(r.createdAt)}</p>
      {r.approvedBy && <p>{r.status === "Rejected" ? "Rejected" : "Approved"} by {nameOf.get(r.approvedBy) ?? "-"} · {formatDateTime(r.approvedAt)}</p>}
      {r.sentAt && <p>Sent by {nameOf.get(r.sentBy) ?? "-"} · {formatDateTime(r.sentAt)}</p>}
    </div>
  );

  return (
    <>
      <PageHeader
        title="Reminders"
        subtitle="Staff request, admin approves, then you open WhatsApp and press Send yourself"
      />
      <ErrorBanner message={sp.error} />

      <nav aria-label="Filter by status" className="stat-strip mb-6 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
        {["", ...STATUSES].map((st) => {
          const current = (sp.status ?? "") === st;
          return (
            <Link
              key={st || "All"}
              href={st ? `/reminders?status=${st}` : "/reminders"}
              aria-current={current ? "page" : undefined}
              className={`group min-w-0 border-b-2 p-4 transition-colors hover:!bg-ink-850 ${current ? "border-accent-400 !bg-ink-850" : "border-transparent"}`}
            >
              <span className={`block text-xs font-semibold group-hover:text-accent-400 ${current ? "text-accent-400" : "text-muted"}`}>{st || "All"}</span>
              <span className="figure mt-2 block text-3xl leading-none">{st ? count(st) : mine.length}</span>
              <span className="mt-2 block text-xs text-muted">{st ? HINTS[st] : "Every reminder"}</span>
            </Link>
          );
        })}
      </nav>

      {p.rows.length === 0 ? (
        <div className="card"><Empty title="No reminders" hint="Open a client with a pending balance and request a reminder." /></div>
      ) : (
        <div className="space-y-8">
          {openRows.length > 0 && (
            <section aria-labelledby="open-h">
              <h2 id="open-h" className="display mb-3 text-lg">Open follow-ups</h2>
              <ul className="card divide-y divide-line-soft p-0">
                {openRows.map((r) => (
                  <li key={r.id} className="flex gap-4 p-4 sm:p-5">
                    <span aria-hidden className={`w-0.5 shrink-0 self-stretch rounded-full ${r.dueDate && r.dueDate < today ? "bg-bad" : r.dueDate === today ? "bg-warn" : "bg-accent-400"}`} />
                    <div className="grid min-w-0 flex-1 gap-3 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)_minmax(0,1.4fr)_auto] xl:items-center">
                      {client(r)}
                      <div>
                        <p className="text-sm text-strong">Due {formatDate(r.dueDate)}</p>
                        <DueBadge date={r.dueDate} />
                      </div>
                      {trail(r)}
                      <div className="flex flex-wrap items-center gap-3 xl:justify-end">
                        <Badge value={r.status} />
                        {rowActions(r)}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {historyRows.length > 0 && (
            <section aria-labelledby="hist-h">
              <h2 id="hist-h" className="eyebrow mb-3">History</h2>
              <ul className="divide-y divide-line-soft border-y border-line-soft">
                {historyRows.map((r) => (
                  <li key={r.id} className="grid min-w-0 gap-2 px-1 py-3 text-sm md:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)_minmax(0,1.6fr)_auto] md:items-center md:gap-4">
                    {client(r)}
                    <p className="text-xs text-muted">Due {formatDate(r.dueDate)}</p>
                    {trail(r)}
                    <div className="md:justify-self-end"><Badge value={r.status} /></div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
      <Pagination current={p.current} pages={p.pages} total={p.total} basePath="/reminders" params={{ status: sp.status }} />
    </>
  );
}
