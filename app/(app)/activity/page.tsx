import Link from "next/link";
import { Bell, ChevronDown, IndianRupee, KeyRound, Settings, Sparkles, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { listAudit, listClients, listPayments, listReminders, listUsers } from "@/lib/db";
import { canViewClient, isManager } from "@/lib/permissions";
import type { AuditEntry } from "@/lib/types";
import { dateIST, formatDate, formatDateTime } from "@/lib/utils";
import { Empty, PageHeader, Pagination, paginate } from "@/components/ui";
import { actionLabel } from "./labels";

export const metadata = { title: "Activity" };

type Search = { page?: string; user?: string; kind?: string; from?: string; to?: string; q?: string };

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const timeIST = new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" });

const CATEGORIES: Record<string, { label: string; icon: LucideIcon; tone: string; prefixes: string[] }> = {
  clients: { label: "Clients", icon: Users, tone: "text-info", prefixes: ["client", "note", "link"] },
  payments: { label: "Payments", icon: IndianRupee, tone: "text-ok", prefixes: ["payment", "invoice"] },
  reminders: { label: "Reminders", icon: Bell, tone: "text-warn", prefixes: ["reminder"] },
  intelligence: { label: "AI & automation", icon: Sparkles, tone: "text-violet", prefixes: ["ai", "automation"] },
  access: { label: "Accounts & sign-in", icon: KeyRound, tone: "text-violet", prefixes: ["login", "logout", "password", "user"] },
  system: { label: "System & exports", icon: Settings, tone: "text-muted", prefixes: ["settings", "backup", "export"] },
};

function categoryOf(action: string): string {
  const prefix = action.split(".")[0];
  return Object.keys(CATEGORIES).find((k) => CATEGORIES[k].prefixes.includes(prefix)) ?? "system";
}

const isAlert = (action: string) =>
  action === "payment.void" || action === "client.delete" || action === "login.failed" || action === "login.locked";

export default async function ActivityPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const user = await requireUser();
  const manager = isManager(user);
  const [all, users, clients, payments, reminders] = await Promise.all([
    listAudit(), // newest first
    manager ? listUsers() : Promise.resolve([]),
    listClients(),
    listPayments(),
    listReminders(),
  ]);

  const clientById = new Map(clients.map((c) => [c.id, c]));
  const clientIdOf: Record<string, Map<string, string>> = {
    client: new Map(clients.map((c) => [c.id, c.id])),
    payment: new Map(payments.map((p) => [p.id, p.clientId])),
    reminder: new Map(reminders.map((r) => [r.id, r.clientId])),
  };
  const HREF: Record<string, (id: string) => string> = {
    client: (id) => `/clients/${encodeURIComponent(id)}`,
    payment: (id) => `/payments/${encodeURIComponent(id)}/receipt`,
    reminder: (id) => `/reminders/${encodeURIComponent(id)}`,
  };

  /**
   * Links only to records that exist and that the viewer may open. Staff who have lost access to a
   * record still see their own entry, but not its record ID or stored detail.
   */
  function view(a: AuditEntry) {
    const map = clientIdOf[a.entity];
    if (!map || a.entityId === "bulk") return { ...a, href: "", hidden: false };
    const client = clientById.get(map.get(a.entityId) ?? "");
    const allowed = !!client && canViewClient(user, client);
    const hidden = !manager && !allowed;
    return { ...a, entityId: hidden ? "" : a.entityId, detail: hidden ? "" : a.detail, href: allowed ? HREF[a.entity](a.entityId) : "", hidden };
  }

  const mine = (manager ? all : all.filter((a) => a.userId === user.id)) // staff see only their own
    .map(view)
    .sort((a, b) => b.at.localeCompare(a.at)); // by time, even if rows were moved in the sheet

  const present = new Set(mine.map((a) => categoryOf(a.action)));
  const kinds = Object.keys(CATEGORIES).filter((k) => present.has(k));
  const from = sp.from && DATE.test(sp.from) ? sp.from : "";
  const to = sp.to && DATE.test(sp.to) ? sp.to : "";
  const q = (sp.q ?? "").trim().toLowerCase();
  const rows = mine
    .filter((a) => !manager || !sp.user || a.userId === sp.user)
    .filter((a) => !sp.kind || categoryOf(a.action) === sp.kind || a.action.split(".")[0] === sp.kind)
    .filter((a) => !from || dateIST(a.at) >= from)
    .filter((a) => !to || dateIST(a.at) <= to)
    .filter((a) => !q || `${a.action} ${actionLabel(a.action)} ${a.entity} ${a.entityId} ${a.detail} ${a.userName}`.toLowerCase().includes(q));

  const today = dateIST(new Date().toISOString());
  const yesterday = dateIST(new Date(Date.now() - 86400_000).toISOString());
  const todayCount = mine.filter((a) => dateIST(a.at) === today).length;
  const people = new Set(mine.map((a) => a.userId).filter(Boolean)).size;
  const p = paginate(rows, Number(sp.page) || 1);
  const params = { user: manager ? sp.user : undefined, kind: sp.kind, from: sp.from, to: sp.to, q: sp.q };
  const filtered = Boolean((manager && sp.user) || sp.kind || from || to || q);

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

      <form key={JSON.stringify(params)} className={`card mb-6 grid items-end gap-3 p-4 sm:grid-cols-2 ${manager ? "2xl:grid-cols-[1.2fr_1fr_1fr_150px_150px_auto]" : "2xl:grid-cols-[1.2fr_1fr_150px_150px_auto]"}`} role="search">
        <div className="min-w-0">
          <label htmlFor="q" className="label">Search</label>
          <input id="q" type="search" name="q" defaultValue={sp.q} placeholder="Action, detail or ID" className="input" />
        </div>
        {manager && (
          <div className="min-w-0">
            <label htmlFor="user" className="label">Person</label>
            <select id="user" name="user" defaultValue={sp.user ?? ""} className="input">
              <option value="">All users</option>
              {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </div>
        )}
        <div className="min-w-0">
          <label htmlFor="kind" className="label">Category</label>
          <select id="kind" name="kind" defaultValue={sp.kind ?? ""} className="input">
            <option value="">All categories</option>
            {kinds.map((k) => <option key={k} value={k}>{CATEGORIES[k].label}</option>)}
          </select>
        </div>
        <div className="min-w-0"><label htmlFor="from" className="label">From</label><input id="from" name="from" type="date" defaultValue={from} className="input min-w-0" /></div>
        <div className="min-w-0"><label htmlFor="to" className="label">To</label><input id="to" name="to" type="date" defaultValue={to} className="input min-w-0" /></div>
        <div className="flex gap-2">
          <button type="submit" className="btn-ghost flex-1">Filter</button>
          {filtered && <Link href="/activity" className="btn-ghost">Clear</Link>}
        </div>
      </form>

      {p.rows.length === 0 ? (
        <div className="card">
          {mine.length === 0 ? (
            <Empty title="No activity yet" hint="Actions taken in the CRM will be listed here." />
          ) : (
            <Empty
              title="No matching activity"
              hint={from && to && from > to ? "The From date is after the To date." : "Try a different search or filter."}
              action={<Link href="/activity" className="btn-ghost">Clear filters</Link>}
            />
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {[...days.entries()].map(([day, items]) => (
            <section key={day} aria-labelledby={`day-${day}`}>
              <h2 id={`day-${day}`} className="eyebrow mb-3">{dayName(day)}</h2>
              <ol className="card divide-y divide-line-soft px-3 py-1 sm:px-5">
                {items.map((a) => {
                  const cat = CATEGORIES[categoryOf(a.action)];
                  const Icon = cat.icon;
                  const alert = isAlert(a.action);
                  return (
                    <li key={a.id}>
                      <details className="group">
                        <summary className="flex min-h-11 cursor-pointer list-none items-start gap-3 rounded-lg py-3 text-sm [&::-webkit-details-marker]:hidden">
                          <span className={`grid size-8 shrink-0 place-items-center rounded-lg border ${alert ? "border-bad/40 bg-bad/10 text-bad" : `border-line-soft bg-ink-900 ${cat.tone}`}`}>
                            <Icon className="size-4" aria-hidden />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className={`block break-words font-semibold ${alert ? "text-bad" : "text-strong"}`}>{actionLabel(a.action)}</span>
                            <span className="block break-words text-xs text-muted">{a.userName || "-"} · {cat.label}</span>
                          </span>
                          <time dateTime={a.at} className="shrink-0 pt-0.5 text-xs text-muted">{Number.isNaN(Date.parse(a.at)) ? "-" : timeIST.format(new Date(a.at))}</time>
                          <ChevronDown className="mt-0.5 size-4 shrink-0 text-faint transition-transform group-open:rotate-180" aria-hidden />
                        </summary>
                        <dl className="mb-3 grid gap-3 rounded-xl border border-line-soft bg-ink-900 p-4 text-sm sm:ml-11 sm:grid-cols-2">
                          <div className="min-w-0"><dt className="text-xs text-muted">Time (IST)</dt><dd className="text-body">{formatDateTime(a.at)}</dd></div>
                          <div className="min-w-0"><dt className="text-xs text-muted">Actor</dt><dd className="break-words text-body">{a.userName || "-"}</dd></div>
                          <div className="min-w-0"><dt className="text-xs text-muted">Type</dt><dd className="break-all text-body">{a.action}</dd></div>
                          <div className="min-w-0">
                            <dt className="text-xs text-muted">Related record</dt>
                            <dd className="break-all text-body">
                              {a.hidden ? (
                                "Not available to you"
                              ) : (
                                <>
                                  <span className="capitalize">{a.entity || "-"}</span> {a.entityId}
                                  {a.href && (
                                    <Link href={a.href} className="ml-2 inline-block py-1 font-semibold text-accent-400 underline">
                                      Open {a.entity === "payment" ? "receipt" : a.entity}
                                    </Link>
                                  )}
                                </>
                              )}
                            </dd>
                          </div>
                          {a.detail && (
                            <div className="min-w-0 sm:col-span-2"><dt className="text-xs text-muted">Detail</dt><dd className="whitespace-pre-wrap break-words text-body">{a.detail}</dd></div>
                          )}
                        </dl>
                      </details>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
      )}
      <Pagination current={p.current} pages={p.pages} total={p.total} basePath="/activity" params={params} />
    </>
  );
}
