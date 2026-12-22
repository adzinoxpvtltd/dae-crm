import { KeyRound } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { ActionForm } from "@/components/ActionForm";
import { Field, PageHeader, SectionTitle } from "@/components/ui";
import { InstallCard } from "@/components/InstallApp";
import { changePasswordAction } from "./actions";
import { PasswordInput } from "@/components/PasswordInput";

export const metadata = { title: "My account" };

export default async function AccountPage() {
  const user = await requireUser();
  return (
    <>
      <PageHeader title="My account" subtitle="Your profile and sign-in security" />
      <section className="card relative mb-6 flex max-w-2xl flex-wrap items-center gap-5 overflow-hidden p-6 sm:p-7">
        <div aria-hidden className="sheen" />
        <div aria-hidden className="float-slow pointer-events-none absolute -right-16 -top-20 size-60 rounded-full bg-accent-500/25 blur-[80px]" />
        <span className="relative grid size-16 shrink-0 place-items-center rounded-2xl bg-[image:var(--brand-grad)] text-2xl font-extrabold text-white shadow-[0_14px_34px_-10px_rgb(76_99_255/0.9)]">
          {user.name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase()}
        </span>
        <div className="relative min-w-0">
          <p className="truncate text-2xl font-extrabold tracking-tight text-strong">{user.name}</p>
          <p className="truncate text-sm text-muted">{user.email}</p>
          <span className="badge mt-2 border-violet/40 bg-violet/10 capitalize text-violet">{user.role}</span>
        </div>
      </section>
      <div className="card max-w-2xl p-6 sm:p-7">
        <SectionTitle icon={KeyRound} title="Change password" hint="Use a strong password you do not use anywhere else." />
        <ActionForm action={changePasswordAction} submitLabel="Update password">
          <Field label="Current password" htmlFor="current">
            <PasswordInput id="current" name="current" autoComplete="current-password" required />
          </Field>
          <Field label="New password" htmlFor="next" hint="At least 10 characters with upper case, lower case and a digit">
            <PasswordInput id="next" name="next" autoComplete="new-password" required minLength={10} />
          </Field>
        </ActionForm>
      </div>
      <div className="mt-6"><InstallCard /></div>
    </>
  );
}
