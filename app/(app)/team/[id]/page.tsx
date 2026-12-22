import { notFound } from "next/navigation";
import { KeyRound, UserCog } from "lucide-react";
import { requireManager } from "@/lib/auth";
import { listAudit, listUsers } from "@/lib/db";
import { canManageUser, manageableRoles } from "@/lib/permissions";
import { formatDateTime } from "@/lib/utils";
import { ActionForm } from "@/components/ActionForm";
import { Badge, Empty, Field, SectionTitle } from "@/components/ui";
import { ResetLinkButton } from "@/components/ResetLinkButton";
import { createResetLinkAction, resetPasswordAction, updateUserAction } from "../actions";
import { PasswordInput } from "@/components/PasswordInput";

export default async function TeamMemberPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await requireManager();
  const [users, audit] = await Promise.all([listUsers(), listAudit()]);
  const target = users.find((u) => u.id === id);
  if (!target) notFound();
  const manageable = canManageUser(actor, target);
  const activity = audit.filter((a) => a.userId === id).slice(0, 25);

  return (
    <>
      <section className="card relative mb-6 flex flex-wrap items-center justify-between gap-5 overflow-hidden p-6 sm:p-8">
        <div aria-hidden className="sheen" />
        <div aria-hidden className="float-slow pointer-events-none absolute -right-16 -top-24 size-72 rounded-full bg-accent-500/25 blur-[90px]" />
        <div className="relative flex min-w-0 items-center gap-5">
          <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-[image:var(--brand-grad)] text-2xl font-extrabold text-white shadow-[0_14px_34px_-10px_rgb(76_99_255/0.9)] sm:size-20 sm:text-3xl">
            {target.name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase()}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2"><span className="badge border-violet/40 bg-violet/10 capitalize text-violet">{target.role}</span><Badge value={target.status} /></div>
            <h1 className="mt-2 truncate text-3xl font-extrabold tracking-tight text-strong sm:text-4xl">{target.name}</h1>
            <p className="mt-1 truncate text-sm text-muted">{target.email}</p>
          </div>
        </div>
      </section>

      {manageable ? (
        <div className="mb-8 grid gap-6 lg:grid-cols-2">
          <section className="card p-6 sm:p-7">
            <SectionTitle icon={UserCog} title="Edit account" hint="Name, sign-in email, role and status." />
            <ActionForm action={updateUserAction.bind(null, id)} submitLabel="Save changes">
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
          <section className="card p-6 sm:p-7">
            <SectionTitle icon={KeyRound} title="Reset password" hint="Send a link or set a temporary password." />
            <div className="mb-5 border-b border-line-soft pb-5">
              <p className="mb-3 text-sm text-muted">Let the user choose their own password with a one-hour link:</p>
              <ResetLinkButton action={createResetLinkAction.bind(null, id)} />
            </div>
            <p className="mb-3 text-sm text-muted">Or set a temporary password yourself:</p>
            <ActionForm action={resetPasswordAction.bind(null, id)} submitLabel="Reset password">
              <Field label="New password" htmlFor="password" hint="10+ characters with upper case, lower case and a digit">
                <PasswordInput id="password" name="password" required minLength={10} autoComplete="new-password" />
              </Field>
            </ActionForm>
          </section>
        </div>
      ) : (
        <p className="card mb-8 text-sm text-muted">You do not have permission to modify this account.</p>
      )}

      <h2 className="mb-3 text-base font-bold tracking-tight text-strong">Activity log</h2>
      <div className="card">
        {activity.length === 0 ? <Empty title="No activity yet" /> : (
          <ul className="divide-y divide-line-soft">
            {activity.map((a) => (
              <li key={a.id} className="py-2.5 text-sm">
                <span className="rounded-md border border-line bg-ink-700/60 px-2 py-0.5 text-xs font-semibold text-strong">{a.action}</span>
                <span className="text-muted"> · {a.entity} {a.entityId} · {formatDateTime(a.at)}</span>
                {a.detail && <div className="text-xs text-muted">{a.detail}</div>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
