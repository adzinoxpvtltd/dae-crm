import Link from "next/link";
import { ShieldCheck, UserCheck, UserCog, Users, UserPlus, KeyRound } from "lucide-react";
import { requireManager } from "@/lib/auth";
import { listAudit, listClients, listPayments, listUsers } from "@/lib/db";
import { canManageUser, manageableRoles } from "@/lib/permissions";
import { formatDateTime, formatINR } from "@/lib/utils";
import { ResetLinkButton } from "@/components/ResetLinkButton";
import { ActionForm } from "@/components/ActionForm";
import { Badge, Field, PageHeader, SectionTitle } from "@/components/ui";
import { createResetLinkAction, createUserAction } from "./actions";
import { PasswordInput } from "@/components/PasswordInput";

export const metadata = { title: "Team" };

export default async function TeamPage() {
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

  return (
    <>
      <PageHeader title="Team" subtitle="Accounts, roles and performance" />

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

      <div className="stagger mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { k: "Team members", v: users.length, icon: Users },
          { k: "Active", v: users.filter((u) => u.status === "active").length, icon: UserCheck },
          { k: "Owner + admins", v: users.filter((u) => u.role !== "staff").length, icon: ShieldCheck },
          { k: "Staff", v: users.filter((u) => u.role === "staff").length, icon: UserCog },
        ].map(({ k, v, icon: Icon }) => (
          <div key={k} className="card card-hover overflow-hidden">
            <div aria-hidden className="pointer-events-none absolute -right-8 -top-10 size-28 rounded-full bg-accent-500/10 blur-2xl" />
            <div className="relative flex items-start justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">{k}</p>
              <span className="grid size-9 place-items-center rounded-xl bg-ink-700/80 text-accent-400 ring-1 ring-line"><Icon className="size-[18px]" aria-hidden /></span>
            </div>
            <p className="relative mt-4 text-3xl font-extrabold leading-none tracking-tight text-strong">{v}</p>
          </div>
        ))}
      </div>

      <ul className="stagger grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {users.map((u) => {
          const mine = payments.filter((p) => p.recordedBy === u.id && p.status === "valid");
          const roleStyle = u.role === "owner" ? "border-violet/40 bg-violet/10 text-violet" : u.role === "admin" ? "border-info/40 bg-info/10 text-info" : "border-line bg-ink-700/60 text-muted";
          return (
            <li key={u.id} className="card card-hover flex flex-col">
              <div className="flex items-start gap-3">
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[image:var(--brand-grad)] text-base font-extrabold text-white shadow-[0_10px_24px_-10px_rgb(76_99_255/0.9)]">
                  {u.name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-strong">{u.name}</p>
                  <p className="truncate text-xs text-muted">{u.email}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <span className={`badge capitalize ${roleStyle}`}>{u.role}</span>
                    <Badge value={u.status} />
                  </div>
                </div>
              </div>
              <dl className="mt-5 grid grid-cols-2 gap-2 text-sm">
                {[
                  ["Assigned clients", String(clients.filter((c) => c.assignedTo === u.id && c.status === "active").length)],
                  ["Clients added", String(clients.filter((c) => c.createdBy === u.id).length)],
                  ["Payments entered", String(mine.length)],
                  ["Amount entered", formatINR(mine.reduce((s, p) => s + p.amount, 0))],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-xl border border-line-soft bg-ink-900/40 px-3 py-2">
                    <dt className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">{k}</dt>
                    <dd className="mt-0.5 font-extrabold tracking-tight text-strong">{v}</dd>
                  </div>
                ))}
              </dl>
              <Link href={`/team/${u.id}`} className="btn-ghost mt-5 w-full">{canManageUser(actor, u) ? "Manage" : "View"}</Link>
            </li>
          );
        })}
      </ul>

      <div className="card mt-8 max-w-2xl p-6 sm:p-7">
        <SectionTitle icon={UserPlus} title="Add team member" hint="They can sign in right away with the temporary password." />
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
      </div>
    </>
  );
}
