import Link from "next/link";
import { AlertTriangle, Download, Hourglass, MessageCircle, Phone, Plus, Search, Upload, Users } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { listClients, listPayments, listUsers } from "@/lib/db";
import { groupPaymentsByClient, rateFor, summarizeClient } from "@/lib/finance";
import { canViewClient, isManager } from "@/lib/permissions";
import { formatDate, formatDateTime, formatINR, normalizeMobile, todayIST } from "@/lib/utils";
import { CountText } from "@/components/Motion";
import {
  Badge, DueBadge, Empty, PageHeader, Pagination, SortTh, TableWrap, paginate, sortRows,
} from "@/components/ui";

export const metadata = { title: "Clients" };

type Search = { q?: string; status?: string; stage?: string; page?: string; sort?: string; dir?: string };

function ContactLinks({ mobile, whatsapp, name }: { mobile: string; whatsapp: string; name: string }) {
  const n = normalizeMobile(mobile);
  const wa = normalizeMobile(whatsapp) ?? n;
  return (
    <span className="inline-flex items-center gap-1">
      <a href={`tel:+91${n ?? mobile}`} aria-label={`Call ${name}`} className="grid size-8 place-items-center rounded-lg text-muted transition hover:bg-ink-700 hover:text-accent-400">
        <Phone className="size-4" aria-hidden />
      </a>
      {wa && (
        <a href={`https://wa.me/91${wa}`} target="_blank" rel="noopener noreferrer" aria-label={`Open WhatsApp chat with ${name}`} className="grid size-8 place-items-center rounded-lg text-muted transition hover:bg-ink-700 hover:text-ok">
          <MessageCircle className="size-4" aria-hidden />
        </a>
      )}
    </span>
  );
}

const RemindLink = ({ id }: { id: string }) => (
  <Link href={`/clients/${id}#remind`} className="btn-ghost min-h-9 px-3 py-1 text-xs">Remind</Link>
);

export default async function ClientsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const user = await requireUser();
  const [clients, payments, users] = await Promise.all([listClients(), listPayments(), listUsers()]);
  const byClient = groupPaymentsByClient(payments);
  const nameOf = new Map(users.map((u) => [u.id, u.name]));
  const manager = isManager(user);

  const q = (sp.q ?? "").trim().toLowerCase();
  const status = sp.status ?? "";
  const stage = sp.stage ?? "";
  const today = todayIST();

  const filtered = clients
    .filter((c) => canViewClient(user, c))
    .map((c) => ({ c, s: summarizeClient(c, byClient.get(c.id) ?? []) }))
    .filter(({ c, s }) => {
      if (status === "archived" || stage === "archived") return c.status === "archived";
      if (c.status === "archived") return false;
      if (stage && c.status !== stage) return false;
      if (status && s.state.toLowerCase() !== status) return false;
      if (!q) return true;
      return [c.name, c.mobile, c.whatsapp, c.email, c.id, c.business].some((v) => v.toLowerCase().includes(q));
    });

  const rows = sp.sort
    ? sortRows(filtered, sp.sort, sp.dir, {
        name: (r) => r.c.name.toLowerCase(),
        due: (r) => r.s.nextDue,
        outstanding: (r) => r.s.outstanding,
      })
    : [...filtered].sort((a, b) => b.c.createdAt.localeCompare(a.c.createdAt));

  const totalOut = filtered.reduce((a, x) => a + x.s.outstanding, 0);
  const overdueN = filtered.filter((x) => x.s.state === "Overdue").length;
  const p = paginate(rows, Number(sp.page) || 1);
  const params = { q: sp.q, status: sp.status, stage: sp.stage, sort: sp.sort, dir: sp.dir };
  const emptyAction = <Link href="/clients/new" className="btn-primary"><Plus className="size-4" aria-hidden /> Add client</Link>;

  return (
    <>
      <PageHeader
        title="Clients"
        subtitle={manager ? "All clients" : "Clients assigned to you or added by you"}
        actions={
          <>
            {manager && <Link href="/clients/import" className="btn-ghost"><Upload className="size-4" aria-hidden /> Import CSV</Link>}
            {manager && <a href="/api/export/clients" className="btn-ghost"><Download className="size-4" aria-hidden /> Export CSV</a>}
            <Link href="/clients/new" className="btn-primary"><Plus className="size-4" aria-hidden /> Add client</Link>
          </>
        }
      />

      <div className="stagger mb-6 grid gap-4 sm:grid-cols-3">
        {[
          { k: "Clients in view", v: String(filtered.length), icon: Users, g: true },
          { k: "Outstanding", v: formatINR(totalOut), icon: Hourglass, g: false },
          { k: "Overdue", v: String(overdueN), icon: AlertTriangle, g: false, bad: overdueN > 0 },
        ].map(({ k, v, icon: Icon, g, bad }) => (
          <div key={k} className="card card-hover flex items-center gap-4 overflow-hidden py-4">
            <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${g ? "bg-[image:var(--btn-grad)] text-white shadow-[0_8px_20px_-8px_rgb(76_99_255/0.9)]" : bad ? "bg-bad/15 text-bad ring-1 ring-bad/30" : "bg-ink-700/80 text-accent-400 ring-1 ring-line"}`}><Icon className="size-5" aria-hidden /></span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">{k}</p>
              <p className={`text-2xl font-extrabold leading-tight tracking-tight ${bad ? "text-bad" : "text-strong"}`}><CountText text={v} /></p>
            </div>
          </div>
        ))}
      </div>

      <form className="card mb-6 grid gap-3 p-4 sm:grid-cols-[1fr_160px_160px_auto]" role="search">
        <div className="relative">
          <label htmlFor="q" className="sr-only">Search clients</label>
          <Search className="pointer-events-none absolute left-3 top-3 size-4 text-muted" aria-hidden />
          <input id="q" name="q" defaultValue={sp.q} placeholder="Name, mobile, email or client ID" className="input pl-9" />
        </div>
        <div>
          <label htmlFor="status" className="sr-only">Status</label>
          <select id="status" name="status" defaultValue={status} className="input">
            <option value="">All active</option>
            <option value="unpaid">Unpaid</option>
            <option value="partial">Partial</option>
            <option value="paid">Paid</option>
            <option value="overdue">Overdue</option>
            <option value="archived">Archived</option>
          </select>
        </div>
        <div>
          <label htmlFor="stage" className="sr-only">Stage</label>
          <select id="stage" name="stage" defaultValue={stage} className="input">
            <option value="">All stages</option>
            <option value="lead">Leads</option>
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="closed">Closed</option>
          </select>
        </div>
        <button type="submit" className="btn-ghost">Filter</button>
      </form>

      {p.rows.length === 0 ? (
        <div className="card"><Empty title="No clients found" hint="Add your first client or change the search and filters." action={emptyAction} /></div>
      ) : (
        <>
          {/* Phones: one card per client */}
          <ul className="space-y-3 md:hidden">
            {p.rows.map(({ c, s }) => (
              <li key={c.id} className="card card-hover p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-500/15 text-sm font-extrabold text-accent-400 ring-1 ring-accent-500/25">{c.name.slice(0, 1).toUpperCase()}</span>
                      <div className="min-w-0">
                        <Link href={`/clients/${c.id}`} className="block truncate font-semibold text-strong hover:text-accent-400">{c.name}</Link>
                        <p className="truncate text-xs text-muted">{c.business || c.id}</p>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <Badge value={s.state} />
                    {c.status !== "active" && <span className="text-xs capitalize text-muted">{c.status}</span>}
                  </div>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                  <div><dt className="text-xs text-muted">Outstanding</dt><dd className="font-semibold text-strong">{formatINR(s.outstanding)}</dd></div>
                  <div><dt className="text-xs text-muted">Next due</dt><dd>{formatDate(s.nextDue)}<DueBadge date={s.nextDue} show={s.nextAmount > 0} /></dd></div>
                </dl>
                <div className="mt-3 flex items-center justify-between border-t border-line-soft pt-3">
                  <span className="text-sm text-muted">{c.mobile}</span>
                  <span className="flex items-center gap-1"><ContactLinks mobile={c.mobile} whatsapp={c.whatsapp} name={c.name} />{s.outstanding > 0 && <RemindLink id={c.id} />}</span>
                </div>
              </li>
            ))}
          </ul>

          <div className="hidden md:block">
            <TableWrap>
              <thead>
                <tr>
                  <SortTh label="Client" field="name" basePath="/clients" params={params} sort={sp.sort} dir={sp.dir} />
                  <th className="th">Contact</th><th className="th hidden 2xl:table-cell">Setup</th>
                  <SortTh label="Next due" field="due" basePath="/clients" params={params} sort={sp.sort} dir={sp.dir} />
                  <th className="th">Plan</th>
                  <SortTh label="Outstanding" field="outstanding" basePath="/clients" params={params} sort={sp.sort} dir={sp.dir} />
                  <th className="th">Status</th>{manager && <th className="th">Assigned</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {p.rows.map(({ c, s }) => (
                  <tr key={c.id}>
                    <td className="td">
                      <Link href={`/clients/${c.id}`} className="inline-flex items-center gap-3">
                        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-500/15 text-xs font-extrabold text-accent-400 ring-1 ring-accent-500/25">{c.name.slice(0, 1).toUpperCase()}</span>
                        <span><span className="block font-semibold text-strong hover:text-accent-400">{c.name}</span><span className="block text-xs text-muted">{c.business || c.id}</span></span>
                      </Link>
                    </td>
                    <td className="td"><div className="flex items-center gap-1">{c.mobile}<ContactLinks mobile={c.mobile} whatsapp={c.whatsapp} name={c.name} />{s.outstanding > 0 && <RemindLink id={c.id} />}</div></td>
                    <td className="td hidden 2xl:table-cell">{formatDateTime(c.setupAt)}</td>
                    <td className="td">{formatDate(s.nextDue)}<DueBadge date={s.nextDue} show={s.nextAmount > 0} /></td>
                    <td className="td">{s.monthly ? `${formatINR(rateFor(c, today))}/month` : `${formatINR(s.total)} one-time`}</td>
                    <td className={`td font-extrabold tracking-tight ${s.outstanding > 0 ? "text-strong" : "text-muted"}`}>{formatINR(s.outstanding)}</td>
                    <td className="td"><Badge value={s.state} />{c.status !== "active" && <span className="mt-1 block text-xs capitalize text-muted">{c.status}</span>}</td>
                    {manager && <td className="td">{nameOf.get(c.assignedTo) ?? "-"}</td>}
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          </div>
        </>
      )}
      <Pagination current={p.current} pages={p.pages} total={p.total} basePath="/clients" params={params} />
    </>
  );
}
