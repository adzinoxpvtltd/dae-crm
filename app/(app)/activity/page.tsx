import { Activity, CalendarClock, Users } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { listAudit, listUsers } from "@/lib/db";
import { isManager } from "@/lib/permissions";
import { dateIST, formatDateTime } from "@/lib/utils";
import { Empty, PageHeader, Pagination, TableWrap, paginate } from "@/components/ui";

export const metadata = { title: "Activity" };

type Search = { page?: string; user?: string; kind?: string; from?: string; to?: string; q?: string };

const KIND: Record<string, string> = {
  payment: "border-ok/40 bg-ok/10 text-ok",
  client: "border-accent-500/40 bg-accent-500/10 text-accent-400",
  reminder: "border-warn/40 bg-warn/10 text-warn",
  user: "border-violet/40 bg-violet/10 text-violet",
  login: "border-info/40 bg-info/10 text-info",
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;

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

  return (
    <>
      <PageHeader title="Activity" subtitle={manager ? "Everything that happened in the CRM" : "Your recent activity"} />

      <div className="stagger mb-6 grid gap-4 sm:grid-cols-3">
        {[
          { k: "Events in view", v: rows.length, icon: Activity },
          { k: "Today", v: todayCount, icon: CalendarClock },
          { k: "People active", v: people, icon: Users },
        ].map(({ k, v, icon: Icon }) => (
          <div key={k} className="card card-hover flex items-center gap-4 overflow-hidden py-4">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[image:var(--btn-grad)] text-white shadow-[0_8px_20px_-8px_rgb(76_99_255/0.9)]"><Icon className="size-5" aria-hidden /></span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">{k}</p>
              <p className="text-2xl font-extrabold leading-tight tracking-tight text-strong">{v}</p>
            </div>
          </div>
        ))}
      </div>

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
        <div><label htmlFor="q" className="sr-only">Search</label><input id="q" name="q" defaultValue={sp.q} placeholder="Search detail or ID" className="input" /></div>
        <button type="submit" className="btn-ghost">Filter</button>
      </form>

      {p.rows.length === 0 ? (
        <div className="card"><Empty title="No activity found" hint="Change the filters to see more." /></div>
      ) : (
        <>
          <ul className="space-y-3 md:hidden">
            {p.rows.map((a) => (
              <li key={a.id} className="card p-4">
                <div className="flex items-center justify-between gap-3">
                  <span className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${KIND[a.action.split(".")[0]] ?? "border-line bg-ink-700/60 text-muted"}`}>{a.action}</span>
                  <span className="text-xs text-muted">{formatDateTime(a.at)}</span>
                </div>
                <p className="mt-2 text-sm text-strong">{a.userName || "-"} <span className="text-muted">· {a.entity} {a.entityId}</span></p>
                {a.detail && <p className="mt-1 break-words text-xs text-muted">{a.detail}</p>}
              </li>
            ))}
          </ul>
          <div className="hidden md:block">
        <TableWrap>
          <thead><tr>
            <th className="th">When</th><th className="th">User</th><th className="th">Action</th>
            <th className="th">Record</th><th className="th">Detail</th>
          </tr></thead>
          <tbody className="divide-y divide-line-soft">
            {p.rows.map((a) => (
              <tr key={a.id}>
                <td className="td">{formatDateTime(a.at)}</td>
                <td className="td"><span className="inline-flex items-center gap-2"><span className="grid size-7 place-items-center rounded-lg bg-accent-500/15 text-[11px] font-extrabold text-accent-400 ring-1 ring-accent-500/25">{(a.userName || "?").slice(0, 1).toUpperCase()}</span>{a.userName || "-"}</span></td>
                <td className="td"><span className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${KIND[a.action.split(".")[0]] ?? "border-line bg-ink-700/60 text-muted"}`}>{a.action}</span></td>
                <td className="td">{a.entity} {a.entityId}</td>
                <td className="td max-w-xs truncate text-muted" title={a.detail}>{a.detail}</td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
          </div>
        </>
      )}
      <Pagination current={p.current} pages={p.pages} total={p.total} basePath="/activity" params={params} />
    </>
  );
}
