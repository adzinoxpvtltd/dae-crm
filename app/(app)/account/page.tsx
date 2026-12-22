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
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div className="grid min-w-0 gap-4">
          <section className="card flex min-w-0 items-center gap-4 p-6" aria-labelledby="profile">
            <span aria-hidden className="avatar size-14 text-lg">
              {user.name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase()}
            </span>
            <div className="min-w-0">
              <h2 id="profile" className="display truncate text-xl">{user.name}</h2>
              <p className="truncate text-sm text-muted">{user.email}</p>
              <span className="badge mt-2 border-accent-700 capitalize text-accent-400">{user.role}</span>
            </div>
          </section>
          <InstallCard />
        </div>
        <section className="card min-w-0 p-6 sm:p-7" aria-labelledby="pw">
          <SectionTitle id="pw" icon={KeyRound} title="Change password" hint="Use a strong password you do not use anywhere else." />
        <ActionForm action={changePasswordAction} submitLabel="Update password">
          <Field label="Current password" htmlFor="current">
            <PasswordInput id="current" name="current" autoComplete="current-password" required />
          </Field>
          <Field label="New password" htmlFor="next" hint="At least 10 characters with upper case, lower case and a digit">
            <PasswordInput id="next" name="next" autoComplete="new-password" required minLength={10} />
          </Field>
        </ActionForm>
        </section>
      </div>
    </>
  );
}
