import Link from "next/link";
import { Search as SearchIcon } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { listClients, listReminders, listUsers } from "@/lib/db";
import { canApproveReminder, canViewClient, isManager } from "@/lib/permissions";
import { formatDate, formatDateTime, todayIST } from "@/lib/utils";
import { ConfirmForm } from "@/components/ConfirmForm";
import { Badge, DueBadge, Empty, ErrorBanner, PageHeader, Pagination, paginate } from "@/components/ui";
import { cancelReminderAction } from "./actions";

export const metadata = { title: "Reminders" };

type Search = { status?: string; q?: string; sort?: string; page?: string; error?: string };
const STATUSES = ["Pending", "Approved", "Sent", "Rejected", "Cancelled"];
const HINTS: Record<string, string> = {
  Pending: "Waiting approval", Approved: "Ready to send", Sent: "Marked as sent", Rejected: "Not approved", Cancelled: "Withdrawn",
};
const SORTS: Record<string, string> = { due: "Due date", newest: "Newest request", oldest: "Oldest request", client: "Client name" };
const isOpen = (status: string) => status === "Pending" || status === "Approved";

export default async function RemindersPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const user = await requireUser();
  const [reminders, clients, users] = await Promise.all([listReminders(), listClients(), listUsers()]);
  const visible = new Set(clients.filter((c) => canViewClient(user, c)).map((c) => c.id));
  const nameOf = new Map(users.map((u) => [u.id, u.name]));

  const today = todayIST();
  const mine = reminders.filter((r) => visible.has(r.clientId));
  const q = (sp.q ?? "").trim().toLowerCase();
  const sort = sp.sort && Object.hasOwn(SORTS, sp.sort) ? sp.sort : "due";
  const found = q ? mine.filter((r) => [r.clientName, r.mobile, r.id, r.clientId].some((v) => v.toLowerCase().includes(q))) : mine;
  const count = (st: string) => found.filter((r) => r.status === st).length;
  // Open follow-ups always come first. "Due date" puts the most overdue at the top and history newest first.
  const rows = found
    .filter((r) => !sp.status || r.status === sp.status)
    .sort((a, b) => {
      const open = Number(isOpen(b.status)) - Number(isOpen(a.status));
      if (open) return open;
      const newest = b.createdAt.localeCompare(a.createdAt);
      if (sort === "newest") return newest;
      if (sort === "oldest") return -newest;
      if (sort === "client") return a.clientName.localeCompare(b.clientName) || newest;
      return (isOpen(a.status) ? (a.dueDate || "9999").localeCompare(b.dueDate || "9999") : 0) || newest;
    });
  const listHref = (status: string) => {
    const next = new URLSearchParams();
    if (status) next.set("status", status);
    if (sp.q) next.set("q", sp.q);
    if (sort !== "due") next.set("sort", sort);
    const query = next.toString();
    return query ? `/reminders?${query}` : "/reminders";
  };
  const filtering = Boolean(q || sp.status);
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
                    {r.status === "Pending" && !(isManager(user) && canApproveReminder(user, r.requestedBy)) && (
                      <Link href={`/reminders/${r.id}`} className="btn-ghost min-h-11 px-3 py-1 md:min-h-9">View</Link>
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
              href={listHref(st)}
              aria-current={current ? "page" : undefined}
              className={`group min-w-0 border-b-2 p-4 transition-colors hover:!bg-ink-850 ${current ? "border-accent-400 !bg-ink-850" : "border-transparent"}`}
            >
              <span className={`block text-xs font-semibold group-hover:text-accent-400 ${current ? "text-accent-400" : "text-muted"}`}>{st || "All"}</span>
              <span className="figure mt-2 block text-3xl leading-none">{st ? count(st) : found.length}</span>
              <span className="mt-2 block text-xs text-muted">{st ? HINTS[st] : "Every reminder"}</span>
            </Link>
          );
        })}
      </nav>

      {/* Keyed by the query so the fields reset when search and filters are cleared. */}
      <form key={`${q}|${sort}`} className="card mb-6 grid grid-cols-1 gap-2 p-3 sm:grid-cols-[minmax(0,1fr)_180px_auto]" role="search">
        {sp.status && <input type="hidden" name="status" value={sp.status} />}
        <input type="search" name="q" defaultValue={sp.q ?? ""} aria-label="Search reminders" placeholder="Client, mobile or ID" className="input min-h-11" />
        <select name="sort" defaultValue={sort} aria-label="Sort by" className="input min-h-11">
          {Object.entries(SORTS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <button type="submit" className="btn-ghost min-h-11"><SearchIcon className="size-4" aria-hidden /> Apply</button>
      </form>

      {p.rows.length === 0 ? (
        <div className="card">
          {filtering ? (
            <Empty title="No matching reminders" hint="Nothing fits this search or status." action={<Link href="/reminders" className="btn-ghost min-h-11">Clear search and filters</Link>} />
          ) : (
            <Empty title="No reminders" hint="Open a client with a pending balance and request a reminder." action={<Link href="/clients" className="btn-ghost min-h-11">Go to clients</Link>} />
          )}
        </div>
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
                    <div className="flex items-center gap-3 md:justify-self-end">
                      <Badge value={r.status} />
                      <Link href={`/reminders/${r.id}`} aria-label={`View reminder for ${r.clientName}`} className="inline-flex min-h-11 items-center text-xs font-semibold text-muted hover:text-accent-400 md:min-h-9">View</Link>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
      <Pagination current={p.current} pages={p.pages} total={p.total} basePath="/reminders" params={{ status: sp.status, q: sp.q, sort: sort === "due" ? undefined : sort }} />
    </>
  );
}
