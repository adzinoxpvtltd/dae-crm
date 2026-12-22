import Link from "next/link";
import { Download, MessageCircle, Phone, Plus, Search, Upload } from "lucide-react";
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
      <a href={`tel:+91${n ?? mobile}`} aria-label={`Call ${name}`} className="grid size-11 place-items-center rounded-lg text-muted transition hover:bg-ink-700 hover:text-accent-400 md:size-8">
        <Phone className="size-4" aria-hidden />
      </a>
      {wa && (
        <a href={`https://wa.me/91${wa}`} target="_blank" rel="noopener noreferrer" aria-label={`Open WhatsApp chat with ${name}`} className="grid size-11 place-items-center rounded-lg text-muted transition hover:bg-ink-700 hover:text-ok md:size-8">
          <MessageCircle className="size-4" aria-hidden />
        </a>
      )}
    </span>
  );
}

const RemindLink = ({ id }: { id: string }) => (
  <Link href={`/clients/${id}#remind`} className="btn-ghost min-h-11 px-3 py-1 text-xs md:min-h-9">Remind</Link>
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
  const filtering = Boolean(q || status || stage);
  const clearHref = sp.sort ? `/clients?${new URLSearchParams({ sort: sp.sort, dir: sp.dir ?? "desc" })}` : "/clients";
  const emptyAction = filtering
    ? <Link href={clearHref} className="btn-ghost min-h-11">Clear search and filters</Link>
    : <Link href="/clients/new" className="btn-primary"><Plus className="size-4" aria-hidden /> Add client</Link>;
  const sortHref = (field: string) => {
    const next = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) next.set(k, v);
    next.set("sort", field);
    next.set("dir", sp.sort === field && sp.dir === "asc" ? "desc" : "asc");
    return `/clients?${next}`;
  };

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

      <section aria-label="Summary of clients in view" className="stat-strip mb-4 grid-cols-2 sm:grid-cols-[1.5fr_1fr_1fr]">
        <div className="col-span-2 min-w-0 p-5 sm:col-span-1 sm:p-6">
          <p className="eyebrow">Outstanding</p>
          <p className="figure mt-3 break-words text-4xl leading-none"><CountText text={formatINR(totalOut)} /></p>
        </div>
        <div className="min-w-0 p-5 sm:p-6">
          <p className="text-xs font-semibold text-muted">Clients in view</p>
          <p className="figure mt-3 text-3xl leading-none"><CountText text={String(filtered.length)} /></p>
        </div>
        <div className="min-w-0 p-5 sm:p-6">
          <p className="text-xs font-semibold text-muted">Overdue</p>
          <p className={`figure mt-3 text-3xl leading-none ${overdueN > 0 ? "!text-bad" : ""}`}><CountText text={String(overdueN)} /></p>
        </div>
      </section>

      {/* Keyed by the query so the fields reset when search and filters are cleared. */}
      <form key={`${q}|${status}|${stage}`} className="card mb-4 grid grid-cols-2 gap-2 p-3 sm:grid-cols-[minmax(0,1fr)_150px_150px_auto]" role="search">
        {sp.sort && <input type="hidden" name="sort" value={sp.sort} />}
        {sp.sort && sp.dir && <input type="hidden" name="dir" value={sp.dir} />}
        <div className="relative col-span-2 min-w-0 sm:col-span-1">
          <label htmlFor="q" className="sr-only">Search clients</label>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input id="q" name="q" defaultValue={sp.q} placeholder="Name, mobile, email or client ID" className="input pl-9" />
        </div>
        <div className="min-w-0">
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
        <div className="min-w-0">
          <label htmlFor="stage" className="sr-only">Stage</label>
          <select id="stage" name="stage" defaultValue={stage} className="input">
            <option value="">All stages</option>
            <option value="lead">Leads</option>
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="closed">Closed</option>
          </select>
        </div>
        <button type="submit" className="btn-ghost col-span-2 min-h-11 sm:col-span-1">Filter</button>
        {filtering && (
          <p className="col-span-full flex flex-wrap items-center gap-x-3 text-xs text-muted">
            <span role="status">{filtered.length} matching {filtered.length === 1 ? "client" : "clients"}</span>
            <Link href={clearHref} className="inline-flex min-h-11 items-center font-semibold text-accent-400 hover:underline md:min-h-8">Clear search and filters</Link>
          </p>
        )}
      </form>

      {p.rows.length === 0 ? (
        <div className="card"><Empty title={filtering ? "No matching clients" : "No clients yet"} hint={filtering ? "Try a different name, mobile number or filter." : "Add your first client to get started."} action={emptyAction} /></div>
      ) : (
        <>
          {/* Phones have no column headers, so sorting is offered here */}
          <nav aria-label="Sort clients" className="mb-3 flex flex-wrap items-center gap-1 text-xs md:hidden">
            <span className="mr-1 text-muted">Sort</span>
            {[["name", "Name"], ["due", "Next due"], ["outstanding", "Outstanding"]].map(([field, label]) => (
              <Link key={field} href={sortHref(field)} aria-current={sp.sort === field ? "true" : undefined}
                className={`inline-flex min-h-11 items-center rounded-lg border px-3 font-semibold ${sp.sort === field ? "border-line text-accent-400" : "border-transparent text-muted"}`}>
                {label}{sp.sort === field ? (sp.dir === "asc" ? " ↑" : " ↓") : ""}
              </Link>
            ))}
          </nav>

          {/* Phones: one card per client */}
          <ul className="space-y-3 md:hidden">
            {p.rows.map(({ c, s }) => (
              <li key={c.id} className="card card-hover p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span aria-hidden className="avatar size-10">{c.name.slice(0, 1).toUpperCase()}</span>
                    <div className="min-w-0">
                      <Link href={`/clients/${c.id}`} className="block truncate py-0.5 font-semibold text-strong hover:text-accent-400">{c.name}</Link>
                      <p className="truncate text-xs text-muted">{c.business || c.id}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <Badge value={s.state} />
                    {c.status !== "active" && <span className="text-xs capitalize text-muted">{c.status}</span>}
                  </div>
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div className="min-w-0"><dt className="text-xs text-muted">Outstanding</dt><dd className={`figure mt-0.5 break-words text-2xl leading-tight ${s.outstanding > 0 ? "" : "!text-muted"}`}>{formatINR(s.outstanding)}</dd></div>
                  <div className="min-w-0 text-right"><dt className="text-xs text-muted">Next due</dt><dd className="mt-1 text-strong">{formatDate(s.nextDue)}<DueBadge date={s.nextDue} show={s.nextAmount > 0} /></dd></div>
                </dl>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-2">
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
                      <Link href={`/clients/${c.id}`} className="group inline-flex items-center gap-3">
                        <span aria-hidden className="avatar size-9">{c.name.slice(0, 1).toUpperCase()}</span>
                        <span><span className="block font-semibold text-strong group-hover:text-accent-400">{c.name}</span><span className="block text-xs text-muted">{c.business || c.id}</span></span>
                      </Link>
                    </td>
                    <td className="td"><div className="flex items-center gap-1">{c.mobile}<ContactLinks mobile={c.mobile} whatsapp={c.whatsapp} name={c.name} />{s.outstanding > 0 && <RemindLink id={c.id} />}</div></td>
                    <td className="td hidden text-muted 2xl:table-cell">{formatDateTime(c.setupAt)}</td>
                    <td className="td">{formatDate(s.nextDue)}<DueBadge date={s.nextDue} show={s.nextAmount > 0} /></td>
                    <td className="td text-muted">{s.monthly ? `${formatINR(rateFor(c, today))}/month` : `${formatINR(s.total)} one-time`}</td>
                    <td className={`td figure !text-lg ${s.outstanding > 0 ? "" : "!text-muted"}`}>{formatINR(s.outstanding)}</td>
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
