import Link from "next/link";
import { BellRing, CheckCheck, Clock3, Send } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { listClients, listReminders, listUsers } from "@/lib/db";
import { canApproveReminder, canViewClient, isManager } from "@/lib/permissions";
import { formatDate, formatDateTime } from "@/lib/utils";
import { ConfirmForm } from "@/components/ConfirmForm";
import { Badge, Empty, ErrorBanner, PageHeader, Pagination, TableWrap, paginate } from "@/components/ui";
import { cancelReminderAction } from "./actions";

export const metadata = { title: "Reminders" };

type Search = { status?: string; page?: string; error?: string };
const STATUSES = ["Pending", "Approved", "Sent", "Rejected", "Cancelled"];

export default async function RemindersPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const user = await requireUser();
  const [reminders, clients, users] = await Promise.all([listReminders(), listClients(), listUsers()]);
  const visible = new Set(clients.filter((c) => canViewClient(user, c)).map((c) => c.id));
  const nameOf = new Map(users.map((u) => [u.id, u.name]));

  const rows = reminders
    .filter((r) => visible.has(r.clientId))
    .filter((r) => !sp.status || r.status === sp.status)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const mine = reminders.filter((r) => visible.has(r.clientId));
  const count = (st: string) => mine.filter((r) => r.status === st).length;
  const p = paginate(rows, Number(sp.page) || 1);

  const rowActions = (r: (typeof rows)[number]) => (
    <div className="flex flex-wrap items-center gap-2">
                    {r.status === "Pending" && isManager(user) && canApproveReminder(user, r.requestedBy) && (
                      <Link href={`/reminders/${r.id}`} className="btn-primary min-h-8 px-3 py-1">Review</Link>
                    )}
                    {r.status === "Pending" && isManager(user) && !canApproveReminder(user, r.requestedBy) && (
                      <span className="text-xs text-muted">Waiting for another approver</span>
                    )}
                    {r.status === "Approved" && (
                      <Link href={`/reminders/${r.id}`} className="btn-primary min-h-8 px-3 py-1">Open WhatsApp</Link>
                    )}
                    {(r.status === "Pending" || r.status === "Approved") && (isManager(user) || r.requestedBy === user.id) && (
                      <ConfirmForm action={cancelReminderAction} confirmMessage="Cancel this reminder?" label="Cancel reminder" cancelLabel="Keep it" className="rounded-lg px-2 py-1 text-xs font-semibold text-bad transition hover:bg-bad/15">
                        <input type="hidden" name="id" value={r.id} />
                      </ConfirmForm>
                    )}
    </div>
  );

  return (
    <>
      <PageHeader
        title="Reminders"
        subtitle="Staff request, admin approves, then you open WhatsApp and press Send yourself"
      />
      <ErrorBanner message={sp.error} />

      <div className="stagger mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { k: "Waiting approval", st: "Pending", icon: Clock3, tone: "warn" },
          { k: "Ready to send", st: "Approved", icon: BellRing, tone: "accent" },
          { k: "Sent", st: "Sent", icon: Send, tone: "info" },
          { k: "Rejected / cancelled", st: "", icon: CheckCheck, tone: "muted" },
        ].map(({ k, st, icon: Icon, tone }) => {
          const n = st ? count(st) : count("Rejected") + count("Cancelled");
          const tint = { warn: "bg-warn/15 text-warn ring-warn/30", accent: "bg-[image:var(--btn-grad)] text-white ring-transparent shadow-[0_8px_20px_-8px_rgb(76_99_255/0.9)]", info: "bg-info/15 text-info ring-info/30", muted: "bg-ink-700 text-muted ring-line" }[tone];
          return (
            <div key={k} className="card card-hover overflow-hidden">
              <div aria-hidden className="pointer-events-none absolute -right-8 -top-10 size-28 rounded-full bg-accent-500/10 blur-2xl" />
              <div className="relative flex items-start justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">{k}</p>
                <span className={`grid size-9 shrink-0 place-items-center rounded-xl ring-1 ${tint}`}><Icon className="size-[18px]" aria-hidden /></span>
              </div>
              <p className="relative mt-4 text-3xl font-extrabold leading-none tracking-tight text-strong">{n}</p>
            </div>
          );
        })}
      </div>

      <nav aria-label="Filter by status" className="mb-5 flex w-fit max-w-full flex-wrap gap-1 rounded-2xl border border-line-soft bg-ink-800/60 p-1 backdrop-blur">
        {[["", "All"], ...STATUSES.map((s) => [s, s])].map(([value, label]) => (
          <Link
            key={label}
            href={value ? `/reminders?status=${value}` : "/reminders"}
            aria-current={(sp.status ?? "") === value ? "page" : undefined}
            className={`btn min-h-9 rounded-xl px-4 ${(sp.status ?? "") === value ? "bg-[image:var(--btn-grad)] text-white shadow-[0_6px_18px_-6px_rgb(76_99_255/0.9)]" : "text-muted hover:text-strong"}`}
          >
            {label}
          </Link>
        ))}
      </nav>

      {p.rows.length === 0 ? (
        <div className="card"><Empty title="No reminders" hint="Open a client with a pending balance and request a reminder." /></div>
      ) : (
        <>
          <ul className="space-y-3 md:hidden">
            {p.rows.map((r) => (
              <li key={r.id} className="card card-hover p-4">
                <div className="flex items-start justify-between gap-3">
                  <Link href={`/clients/${r.clientId}`} className="inline-flex min-w-0 items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-500/15 text-sm font-extrabold text-accent-400 ring-1 ring-accent-500/25">{r.clientName.slice(0, 1).toUpperCase()}</span>
                    <span className="min-w-0"><span className="block truncate font-semibold text-strong">{r.clientName}</span><span className="block text-xs text-muted">{r.mobile} · due {formatDate(r.dueDate)}</span></span>
                  </Link>
                  <Badge value={r.status} />
                </div>
                <p className="mt-3 text-xs text-muted">Requested by {nameOf.get(r.requestedBy) ?? "-"} · {formatDateTime(r.createdAt)}</p>
                <div className="mt-3 border-t border-line-soft pt-3">{rowActions(r)}</div>
              </li>
            ))}
          </ul>
          <div className="hidden md:block">
        <TableWrap>
          <thead><tr>
            <th className="th">Client</th><th className="th">Mobile</th><th className="th">Due</th>
            <th className="th">Requested by</th><th className="th">Approved by</th><th className="th">Sent</th>
            <th className="th">Status</th><th className="th">Actions</th>
          </tr></thead>
          <tbody className="divide-y divide-line-soft">
            {p.rows.map((r) => (
              <tr key={r.id} className="align-top">
                <td className="td"><Link href={`/clients/${r.clientId}`} className="inline-flex items-center gap-2.5 font-semibold text-strong hover:text-accent-400"><span className="grid size-8 place-items-center rounded-lg bg-accent-500/15 text-xs font-extrabold text-accent-400 ring-1 ring-accent-500/25">{r.clientName.slice(0, 1).toUpperCase()}</span>{r.clientName}</Link></td>
                <td className="td">{r.mobile}</td>
                <td className="td">{formatDate(r.dueDate)}</td>
                <td className="td">{nameOf.get(r.requestedBy) ?? "-"}<div className="text-xs text-muted">{formatDateTime(r.createdAt)}</div></td>
                <td className="td">{r.approvedBy ? <>{nameOf.get(r.approvedBy) ?? "-"}<div className="text-xs text-muted">{formatDateTime(r.approvedAt)}</div></> : "-"}</td>
                <td className="td">{r.sentAt ? <>{nameOf.get(r.sentBy) ?? "-"}<div className="text-xs text-muted">{formatDateTime(r.sentAt)}</div></> : "-"}</td>
                <td className="td"><Badge value={r.status} /></td>
                <td className="td">
                  {rowActions(r)}
                </td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
          </div>
        </>
      )}
      <Pagination current={p.current} pages={p.pages} total={p.total} basePath="/reminders" params={{ status: sp.status }} />
    </>
  );
}
