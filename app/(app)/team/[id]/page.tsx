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
import { actionLabel } from "../../activity/labels";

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
          </div>
        </div>
      </header>

      {manageable ? (
        <div className="mb-8 grid items-start gap-4 lg:grid-cols-2">
          <section className="card min-w-0 p-6 sm:p-7">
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
          <section className="card min-w-0 p-6 sm:p-7">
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

      <section className="card p-6 sm:p-7" aria-labelledby="log-h">
        <h2 id="log-h" className="display mb-5 text-lg">Activity log</h2>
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
