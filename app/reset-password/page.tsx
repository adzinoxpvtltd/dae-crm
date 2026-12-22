import Link from "next/link";
import { Logo } from "@/components/Logo";
import { ActionForm } from "@/components/ActionForm";
import { Field } from "@/components/ui";
import { verifyResetToken } from "@/lib/reset-token";
import { resetWithTokenAction } from "./actions";
import { PasswordInput } from "@/components/PasswordInput";

export const dynamic = "force-dynamic";
export const metadata = { title: "Set new password", robots: { index: false } };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const user = token ? await verifyResetToken(token) : null;

  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden px-4 py-12">
      <div aria-hidden className="float-slow pointer-events-none absolute -top-32 left-1/2 size-[520px] -translate-x-1/2 rounded-full bg-accent-500/20 blur-[120px]" />
      <div className="page-enter relative w-full max-w-sm">
        <div className="mb-8 flex justify-center"><Logo stacked /></div>
        {user ? (
          <>
            <h1 className="text-3xl font-extrabold tracking-tight text-strong">Set a new password</h1>
            <p className="mb-6 mt-1 text-sm text-muted">For {user.email}</p>
            <div className="card p-6 sm:p-7">
              <ActionForm action={resetWithTokenAction} submitLabel="Save new password">
                <input type="hidden" name="token" value={token} />
                <Field label="New password" htmlFor="password" hint="At least 10 characters with upper case, lower case and a digit">
                  <PasswordInput id="password" name="password" autoComplete="new-password" required minLength={10} />
                </Field>
              </ActionForm>
            </div>
          </>
        ) : (
          <div className="card p-7 text-center">
            <h1 className="text-lg font-bold text-strong">Link expired</h1>
            <p className="mt-2 text-sm text-muted">This reset link is invalid, expired or was already used. Ask your admin for a new link.</p>
            <Link href="/login" className="btn-primary mt-5">Back to sign in</Link>
          </div>
        )}
      </div>
    </main>
  );
}
