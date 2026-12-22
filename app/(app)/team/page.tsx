import Link from "next/link";
import { KeyRound, Search, UserPlus } from "lucide-react";
import { requireManager } from "@/lib/auth";
import { listAudit, listClients, listPayments, listUsers } from "@/lib/db";
import { canManageUser, manageableRoles } from "@/lib/permissions";
import { formatDateTime, formatINR } from "@/lib/utils";
import { ResetLinkButton } from "@/components/ResetLinkButton";
import { ActionForm } from "@/components/ActionForm";
import { Badge, Empty, Field, PageHeader, SectionTitle } from "@/components/ui";
import { createResetLinkAction, createUserAction } from "./actions";
import { PasswordInput } from "@/components/PasswordInput";

export const metadata = { title: "Team" };

type Search = { q?: string; role?: string; status?: string };

export default async function TeamPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const actor = await requireManager();
  const [users, clients, payments, audit] = await Promise.all([listUsers(), listClients(), listPayments(), listAudit()]);

  // Reset requests from the last 7 days that have not been followed by a password change.
  const weekAgo = Date.now() - 7 * 86400_000;
  const DONE = new Set(["user.password_reset", "password.reset_via_link", "user.password_change"]);
  const requests = users
    .filter((u) => canManageUser(actor, u) && u.status === "active")
    .map((u) => {
      const mine = audit.filter((a) => a.entityId === u.id);
      const asked = mine.filter((a) => a.action === "password.reset_requested").map((a) => a.at).sort().pop();
      const done = mine.filter((a) => DONE.has(a.action)).map((a) => a.at).sort().pop();
      return { u, asked, done };
    })
    .filter((r) => r.asked && Date.parse(r.asked) > weekAgo && (!r.done || r.done < r.asked!));
  const roles = manageableRoles(actor);

  // Directory filters come from the URL; unknown values are ignored.
  const q = String(sp.q ?? "").trim().toLowerCase();
  const role = ["owner", "admin", "staff"].find((r) => r === sp.role) ?? "";
  const status = ["active", "inactive"].find((r) => r === sp.status) ?? "";
  const filtered = !!(q || role || status);
  const shown = users.filter(
    (u) => (!q || `${u.name} ${u.email}`.toLowerCase().includes(q)) && (!role || u.role === role) && (!status || u.status === status),
  );

  return (
    <>
      <PageHeader
        title="Team"
        subtitle="Accounts, roles and performance"
        actions={<a href="#add-member" className="btn-ghost max-sm:min-h-11"><UserPlus className="size-4" aria-hidden /> Add team member</a>}
      />

      {requests.length > 0 && (
        <section className="card mb-6 !border-warn/40 p-6" aria-labelledby="resets">
          <SectionTitle id="resets" icon={KeyRound} title={`Password reset requests (${requests.length})`} hint="These people asked for a reset. Create a link and send it to them." />
          <ul className="divide-y divide-line-soft">
            {requests.map(({ u, asked }) => (
              <li key={u.id} className="flex flex-wrap items-start justify-between gap-4 py-3">
                <div>
                  <p className="font-medium text-strong">{u.name}</p>
                  <p className="text-xs text-muted">{u.email} · asked {formatDateTime(asked!)}</p>
                </div>
                <div className="min-w-[260px] flex-1 sm:max-w-md"><ResetLinkButton action={createResetLinkAction.bind(null, u.id)} /></div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <dl className="stat-strip mb-6 grid-cols-2 lg:grid-cols-4">
        {[
          { k: "Team members", v: users.length },
          { k: "Active", v: users.filter((u) => u.status === "active").length },
          { k: "Owner + admins", v: users.filter((u) => u.role !== "staff").length },
          { k: "Staff", v: users.filter((u) => u.role === "staff").length },
        ].map(({ k, v }) => (
          <div key={k} className="min-w-0 p-5">
            <dt className="text-xs font-semibold text-muted">{k}</dt>
            <dd className="figure mt-2 text-3xl leading-none">{v}</dd>
          </div>
        ))}
      </dl>

      {/* Keyed so the fields follow the URL after "Clear". */}
      <form key={`${q}|${role}|${status}`} method="get" role="search" aria-label="Filter members" className="card mb-4 grid gap-3 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-[minmax(0,1fr)_10rem_10rem_auto] lg:items-end">
        <div className="min-w-0 sm:col-span-2 lg:col-span-1">
          <label htmlFor="q" className="label">Search</label>
          <input id="q" name="q" type="search" defaultValue={sp.q ?? ""} placeholder="Name or email" maxLength={100} className="input" />
        </div>
        <div className="min-w-0">
          <label htmlFor="f-role" className="label">Role</label>
          <select id="f-role" name="role" defaultValue={role} className="input capitalize">
            <option value="">All roles</option>
            {["owner", "admin", "staff"].map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>
        <div className="min-w-0">
          <label htmlFor="f-status" className="label">Status</label>
          <select id="f-status" name="status" defaultValue={status} className="input">
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
        <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-1">
          <button type="submit" className="btn-ghost max-sm:min-h-11"><Search className="size-4" aria-hidden /> Apply</button>
          {filtered && <Link href="/team" className="btn-ghost max-sm:min-h-11">Clear</Link>}
        </div>
      </form>
      <p className="mb-3 text-xs text-muted" role="status">{filtered ? `${shown.length} of ${users.length} members` : `${users.length} members`}</p>

      {shown.length === 0 ? <div className="card p-6"><Empty title="No members match these filters" /></div> : (
      <ul className="card divide-y divide-line-soft p-0" aria-label="Members">
        {shown.map((u) => {
          const mine = payments.filter((p) => p.recordedBy === u.id && p.status === "valid");
          const roleStyle = u.role === "staff" ? "border-line bg-ink-700/60 text-muted" : "border-accent-700 text-accent-400";
          return (
            <li key={u.id} className="grid min-w-0 gap-4 p-4 sm:p-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,2fr)_auto] xl:items-center">
              <div className="flex min-w-0 items-start gap-3">
                <span aria-hidden className="avatar size-11">
                  {u.name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-strong">{u.name}</p>
                  <p className="truncate text-xs text-muted">{u.email}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <span className={`badge capitalize ${roleStyle}`}>{u.role}</span>
                    <Badge value={u.status} />
                  </div>
                </div>
              </div>
              <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                {[
                  ["Assigned clients", String(clients.filter((c) => c.assignedTo === u.id && c.status === "active").length)],
                  ["Clients added", String(clients.filter((c) => c.createdBy === u.id).length)],
                  ["Payments entered", String(mine.length)],
                  ["Amount entered", formatINR(mine.reduce((s, p) => s + p.amount, 0))],
                ].map(([k, v]) => (
                  <div key={k} className="min-w-0 border-l border-line-soft pl-3">
                    <dt className="text-xs text-muted">{k}</dt>
                    <dd className="figure mt-1 break-words text-lg leading-tight">{v}</dd>
                  </div>
                ))}
              </dl>
              <Link href={`/team/${u.id}`} className="btn-ghost max-sm:min-h-11" aria-label={`${canManageUser(actor, u) ? "Manage" : "View"} ${u.name}`}>{canManageUser(actor, u) ? "Manage" : "View"}</Link>
            </li>
          );
        })}
      </ul>
      )}

      <section id="add-member" className="card mt-8 max-w-3xl scroll-mt-24 p-6 sm:p-7" aria-labelledby="add-h">
        <SectionTitle id="add-h" icon={UserPlus} title="Add team member" hint="They can sign in right away with the temporary password." />
        <ActionForm action={createUserAction} submitLabel="Create account">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name *" htmlFor="name"><input id="name" name="name" required maxLength={100} className="input" /></Field>
            <Field label="Email *" htmlFor="email"><input id="email" name="email" type="email" required className="input" autoComplete="off" /></Field>
            <Field label="Role *" htmlFor="role">
              <select id="role" name="role" required defaultValue="staff" className="input">
                {roles.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </Field>
            <Field label="Temporary password *" htmlFor="password" hint="10+ characters with upper case, lower case and a digit">
              <PasswordInput id="password" name="password" required minLength={10} autoComplete="new-password" />
            </Field>
          </div>
        </ActionForm>
      </section>
    </>
  );
}
