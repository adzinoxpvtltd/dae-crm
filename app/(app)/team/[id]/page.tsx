import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, KeyRound, Minus, ShieldCheck, UserCog } from "lucide-react";
import { requireManager } from "@/lib/auth";
import { listAudit, listClients, listPayments, listUsers } from "@/lib/db";
import { canManageUser, manageableRoles } from "@/lib/permissions";
import { formatDate, formatDateTime, formatINR } from "@/lib/utils";
import { ActionForm } from "@/components/ActionForm";
import { Badge, Empty, Field, SectionTitle } from "@/components/ui";
import { ResetLinkButton } from "@/components/ResetLinkButton";
import { createResetLinkAction, resetPasswordAction, updateUserAction } from "../actions";
import { PasswordInput } from "@/components/PasswordInput";
import { actionLabel } from "../../activity/labels";
import type { Role } from "@/lib/types";

/**
 * Plain-language summary of the checks in lib/permissions.ts and in the pages, actions and API routes.
 * It only describes them; nothing here grants access. Update it when a guard changes.
 */
const CAPABILITIES: { label: string; roles: Record<Role, string | false> }[] = [
  { label: "Clients", roles: { owner: "All clients: add and edit, including billing and assignment", admin: "All clients: add and edit, including billing and assignment", staff: "Only clients assigned to or added by them: set billing when adding; later can change details and due dates, but not amounts, billing type or assignment" } },
  { label: "Pause, close, archive, delete and import clients", roles: { owner: "Yes", admin: "Yes", staff: false } },
  { label: "Payments", roles: { owner: "Record, edit, void and restore", admin: "Record, edit, void and restore", staff: "Record for their own clients and open receipts; cannot edit or void" } },
  { label: "Reminders", roles: { owner: "Own requests need no approval; can approve any request", admin: "Can approve other people's requests, not their own", staff: "Request for their own clients and mark approved ones sent; cannot approve" } },
  { label: "Reports and data exports", roles: { owner: "Yes", admin: "Yes", staff: false } },
  { label: "Team accounts", roles: { owner: "Add and manage admins and staff", admin: "Add and manage staff only", staff: false } },
  { label: "Activity log", roles: { owner: "Everyone's activity", admin: "Everyone's activity", staff: "Their own activity only" } },
  { label: "Business settings and backup", roles: { owner: "Yes", admin: false, staff: false } },
];

export default async function TeamMemberPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await requireManager();
  const [users, audit, clients, payments] = await Promise.all([listUsers(), listAudit(), listClients(), listPayments()]);
  const target = users.find((u) => u.id === id);
  if (!target) notFound();
  const manageable = canManageUser(actor, target);
  const activity = audit.filter((a) => a.userId === id).slice(0, 25);
  const entered = payments.filter((p) => p.recordedBy === id && p.status === "valid"); // voided payments do not count
  const figures = [
    ["Assigned active clients", String(clients.filter((c) => c.assignedTo === id && c.status === "active").length)],
    ["Clients added", String(clients.filter((c) => c.createdBy === id).length)],
    ["Payments entered", String(entered.length)],
    ["Amount entered", formatINR(entered.reduce((s, p) => s + p.amount, 0))],
  ];

  return (
    <>
      <header className="mb-8 flex min-w-0 items-center gap-4 border-b border-line-soft pb-6 sm:gap-5">
        <span aria-hidden className="avatar size-14 text-lg sm:size-16">
          {target.name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase()}
        </span>
        <div className="min-w-0">
          <h1 className="display break-words text-3xl leading-tight sm:text-4xl">{target.name}</h1>
          <p className="mt-1 truncate text-sm text-muted">{target.email}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className={`badge capitalize ${target.role === "staff" ? "border-line bg-ink-700/60 text-muted" : "border-accent-700 text-accent-400"}`}>{target.role}</span>
            <Badge value={target.status} />
            <span className="text-xs text-muted">Added {formatDate(target.createdAt)}</span>
          </div>
        </div>
      </header>

      <dl className="stat-strip mb-4 grid-cols-2 lg:grid-cols-4">
        {figures.map(([k, v]) => (
          <div key={k} className="min-w-0 p-4 sm:p-5">
            <dt className="text-xs font-semibold text-muted">{k}</dt>
            <dd className="figure mt-2 break-words text-2xl leading-tight">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mb-8 text-xs text-muted">All time. Voided payments are not counted.</p>

      <section className="card mb-8 p-6 sm:p-7" aria-labelledby="access-h">
        <SectionTitle id="access-h" icon={ShieldCheck} title="What this role can do" hint={target.status === "active" ? `Access that comes with the ${target.role} role.` : `This account is inactive and cannot sign in. If reactivated, the ${target.role} role allows:`} />
        <dl className="divide-y divide-line-soft">
          {CAPABILITIES.map(({ label, roles }) => {
            const allowed = roles[target.role];
            return (
              <div key={label} className="grid gap-1 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] sm:gap-4">
                <dt className="font-semibold text-strong">{label}</dt>
                <dd className={`flex min-w-0 items-start gap-2 ${allowed ? "text-body" : "text-muted"}`}>
                  {allowed ? <Check className="mt-0.5 size-4 shrink-0 text-accent-400" aria-hidden /> : <Minus className="mt-0.5 size-4 shrink-0" aria-hidden />}
                  <span>{allowed || "No access"}</span>
                </dd>
              </div>
            );
          })}
        </dl>
      </section>

      {manageable ? (
        <div className="mb-8 grid items-start gap-4 lg:grid-cols-2">
          <section className="card min-w-0 p-6 sm:p-7">
            <SectionTitle icon={UserCog} title="Edit account" hint="Name, sign-in email, role and status." />
            <ActionForm
              action={updateUserAction.bind(null, id)}
              submitLabel="Save changes"
              keepValues
              confirmSubmit={{ message: "Change this member's role or status? It changes what they can open in the CRM.", fields: ["role", "status"] }}
            >
              <Field label="Name" htmlFor="name"><input id="name" name="name" required maxLength={100} defaultValue={target.name} className="input" /></Field>
              <Field label="Email (used to sign in)" htmlFor="email"><input id="email" name="email" type="email" required maxLength={200} defaultValue={target.email} className="input" /></Field>
              <Field label="Role" htmlFor="role">
                <select id="role" name="role" defaultValue={target.role} className="input">
                  {manageableRoles(actor).map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </Field>
              <Field label="Status" htmlFor="status" hint="Inactive accounts are signed out immediately and cannot log in">
                <select id="status" name="status" defaultValue={target.status} className="input">
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </Field>
            </ActionForm>
          </section>
          <section className="card min-w-0 p-6 sm:p-7">
            <SectionTitle icon={KeyRound} title="Reset password" hint="Send a link or set a temporary password." />
            <div className="mb-5 border-b border-line-soft pb-5">
              <p className="mb-3 text-sm text-muted">Let the user choose their own password with a one-hour link:</p>
              <ResetLinkButton action={createResetLinkAction.bind(null, id)} />
            </div>
            <p className="mb-3 text-sm text-muted">Or set a temporary password yourself:</p>
            <ActionForm action={resetPasswordAction.bind(null, id)} submitLabel="Reset password" confirmSubmit={{ message: "Set this new password? The old one stops working." }}>
              <Field label="New password" htmlFor="password" hint="10+ characters with upper case, lower case and a digit">
                <PasswordInput id="password" name="password" required minLength={10} autoComplete="new-password" />
              </Field>
            </ActionForm>
          </section>
        </div>
      ) : (
        <p className="card mb-8 text-sm text-muted">{actor.id === target.id ? <>You cannot change your own role or status here. Your profile and password are in <Link href="/account" className="text-accent-400 underline">My account</Link>.</> : "You do not have permission to modify this account."}</p>
      )}

      <section className="card p-6 sm:p-7" aria-labelledby="log-h">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 id="log-h" className="display text-lg">Recent activity</h2>
          <Link href={`/activity?user=${encodeURIComponent(id)}`} className="btn-ghost max-sm:min-h-11">Full history</Link>
        </div>
        {activity.length === 0 ? <Empty title="No activity yet" /> : (
          <ol className="space-y-5 border-l border-line-soft pl-5">
            {activity.map((a) => (
              <li key={a.id} className="relative min-w-0 text-sm">
                <span aria-hidden className="absolute -left-[24px] top-1.5 size-[7px] rounded-full bg-accent-400" />
                <p className="font-semibold text-strong" title={a.action}>{actionLabel(a.action)}</p>
                <p className="break-all text-xs text-muted"><span className="capitalize">{a.entity}</span> {a.entityId} · {formatDateTime(a.at)}</p>
                {a.detail && <p className="mt-1 break-words text-xs text-muted">{a.detail}</p>}
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}
