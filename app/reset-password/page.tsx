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
    <main className="relative grid min-h-screen place-items-center px-6 py-12">
      <div className="page-enter w-full max-w-sm">
        <div className="border-b border-line-soft pb-6"><Logo width={84} /></div>
        <p className="eyebrow mt-8">Account access</p>
        {user ? (
          <>
            <h1 className="display mt-3 text-3xl leading-tight sm:text-4xl">Set a new password</h1>
            <p className="mb-6 mt-3 break-words text-sm text-muted">For {user.email}</p>
            <ActionForm action={resetWithTokenAction} submitLabel="Save new password" className="space-y-4 [&_button[type=submit]]:w-full">
              <input type="hidden" name="token" value={token} />
              <Field label="New password" htmlFor="password" hint="At least 10 characters with upper case, lower case and a digit">
                <PasswordInput id="password" name="password" autoComplete="new-password" required minLength={10} />
              </Field>
            </ActionForm>
          </>
        ) : (
          <>
            <h1 className="display mt-3 text-3xl leading-tight sm:text-4xl">Link expired</h1>
            <p className="mt-3 border-b border-line-soft pb-6 text-sm leading-relaxed text-muted">
              This reset link is invalid, expired or was already used. Ask your admin for a new link.
            </p>
            <Link href="/login" className="btn-primary mt-6 w-full">Back to sign in</Link>
          </>
        )}
      </div>
    </main>
  );
}
