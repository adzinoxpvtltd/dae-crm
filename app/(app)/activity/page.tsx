import { requireUser } from "@/lib/auth";
import { listAudit, listUsers } from "@/lib/db";
import { isManager } from "@/lib/permissions";
import { dateIST, formatDate, formatDateTime } from "@/lib/utils";
import { Empty, PageHeader, Pagination, paginate } from "@/components/ui";
import { actionLabel } from "./labels";

export const metadata = { title: "Activity" };

type Search = { page?: string; user?: string; kind?: string; from?: string; to?: string; q?: string };

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const timeIST = new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" });

export default async function ActivityPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const user = await requireUser();
  const manager = isManager(user);
  const [all, users] = await Promise.all([listAudit(), manager ? listUsers() : Promise.resolve([])]); // newest first
  const mine = manager ? all : all.filter((a) => a.userId === user.id); // staff see only their own

  const kinds = [...new Set(mine.map((a) => a.action.split(".")[0]))].sort();
  const q = (sp.q ?? "").trim().toLowerCase();
  const rows = mine
    .filter((a) => !manager || !sp.user || a.userId === sp.user)
    .filter((a) => !sp.kind || a.action.split(".")[0] === sp.kind)
    .filter((a) => !(sp.from && DATE.test(sp.from)) || dateIST(a.at) >= sp.from!)
    .filter((a) => !(sp.to && DATE.test(sp.to)) || dateIST(a.at) <= sp.to!)
    .filter((a) => !q || `${a.action} ${a.entity} ${a.entityId} ${a.detail} ${a.userName}`.toLowerCase().includes(q));
  const todayCount = mine.filter((a) => dateIST(a.at) === dateIST(new Date().toISOString())).length;
  const people = new Set(mine.map((a) => a.userId)).size;
  const p = paginate(rows, Number(sp.page) || 1);
  const params = { user: sp.user, kind: sp.kind, from: sp.from, to: sp.to, q: sp.q };

  const today = dateIST(new Date().toISOString());
  const yesterday = dateIST(new Date(Date.now() - 86400_000).toISOString());
  const days = new Map<string, typeof p.rows>();
  for (const a of p.rows) {
    const day = dateIST(a.at);
    days.set(day, [...(days.get(day) ?? []), a]);
  }
  const dayName = (day: string) => (day === today ? "Today" : day === yesterday ? "Yesterday" : formatDate(day));

  return (
    <>
      <PageHeader title="Activity" subtitle={manager ? "Everything that happened in the CRM" : "Your recent activity"} />

      <dl className="stat-strip mb-6 grid-cols-3">
        {[
          { k: "Events in view", v: rows.length },
          { k: "Today", v: todayCount },
          { k: "People active", v: people },
        ].map(({ k, v }) => (
          <div key={k} className="min-w-0 p-4 sm:px-6">
            <dt className="text-xs font-semibold text-muted">{k}</dt>
            <dd className="figure mt-2 text-3xl leading-none">{v}</dd>
          </div>
        ))}
      </dl>

      <form className={`card mb-6 grid gap-3 p-4 ${manager ? "sm:grid-cols-2 2xl:grid-cols-[1fr_1fr_150px_150px_1.2fr_auto]" : "sm:grid-cols-2 2xl:grid-cols-[1fr_150px_150px_1.2fr_auto]"}`} role="search">
        {manager && (
          <div>
            <label htmlFor="user" className="sr-only">User</label>
            <select id="user" name="user" defaultValue={sp.user ?? ""} className="input">
              <option value="">All users</option>
              {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </div>
        )}
        <div>
          <label htmlFor="kind" className="sr-only">Type</label>
          <select id="kind" name="kind" defaultValue={sp.kind ?? ""} className="input">
            <option value="">All types</option>
            {kinds.map((k) => <option key={k} value={k} className="capitalize">{k}</option>)}
          </select>
        </div>
        <div><label htmlFor="from" className="sr-only">From date</label><input id="from" name="from" type="date" defaultValue={sp.from} className="input" /></div>
        <div><label htmlFor="to" className="sr-only">To date</label><input id="to" name="to" type="date" defaultValue={sp.to} className="input" /></div>
        <div><label htmlFor="q" className="sr-only">Search</label><input id="q" type="search" name="q" defaultValue={sp.q} placeholder="Search detail or ID" className="input" /></div>
        <button type="submit" className="btn-ghost max-sm:min-h-11">Filter</button>
      </form>

      {p.rows.length === 0 ? (
        <div className="card"><Empty title="No activity found" hint="Change the filters to see more." /></div>
      ) : (
        <div className="space-y-6">
          {[...days.entries()].map(([day, items]) => (
            <section key={day} aria-labelledby={`day-${day}`}>
              <h2 id={`day-${day}`} className="eyebrow mb-3">{dayName(day)}</h2>
              <div className="card p-5 sm:p-6">
                <ol className="space-y-5 border-l border-line-soft pl-5">
                  {items.map((a) => (
                    <li key={a.id} className="relative flex min-w-0 flex-col gap-1 text-sm sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                      <span aria-hidden className={`absolute -left-[24px] top-1.5 size-[7px] rounded-full ${a.action === "payment.void" || a.action === "client.delete" || a.action.startsWith("login.") ? "bg-bad" : "bg-accent-400"}`} />
                      <div className="min-w-0">
                        <p className="break-words text-muted">
                          <span className="font-semibold text-strong">{a.userName || "-"}</span>
                          {" · "}
                          <span className="text-body" title={a.action}>{actionLabel(a.action)}</span>
                        </p>
                        <p className="break-all text-xs text-muted"><span className="capitalize">{a.entity}</span> {a.entityId}</p>
                        {a.detail && <p className="mt-1 break-words text-xs text-muted">{a.detail}</p>}
                      </div>
                      <time dateTime={a.at} title={formatDateTime(a.at)} className="shrink-0 text-xs text-muted">{Number.isNaN(Date.parse(a.at)) ? "-" : timeIST.format(new Date(a.at))}</time>
                    </li>
                  ))}
                </ol>
              </div>
            </section>
          ))}
        </div>
      )}
      <Pagination current={p.current} pages={p.pages} total={p.total} basePath="/activity" params={params} />
    </>
  );
}
