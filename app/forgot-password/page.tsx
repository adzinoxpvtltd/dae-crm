import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/Logo";
import { ActionForm } from "@/components/ActionForm";
import { Field } from "@/components/ui";
import { requestPasswordResetAction } from "./actions";

export const metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <main className="relative grid min-h-screen place-items-center px-6 py-12">
      <div className="page-enter w-full max-w-sm">
        <div className="border-b border-line-soft pb-6"><Logo width={84} /></div>
        <p className="eyebrow mt-8">Account access</p>
        <h1 className="display mt-3 text-3xl leading-tight sm:text-4xl">Forgot your password?</h1>
        <p className="mb-6 mt-3 text-sm leading-relaxed text-muted">
          Enter your email. Your admin gets a notice and sends you a link that works for one hour.
        </p>
        <ActionForm action={requestPasswordResetAction} submitLabel="Request reset link" className="space-y-4 [&_button[type=submit]]:w-full">
          <Field label="Email" htmlFor="email">
            <input id="email" name="email" type="email" autoComplete="username" required className="input" />
          </Field>
        </ActionForm>
        <p className="mt-8 border-t border-line-soft pt-4 text-xs leading-relaxed text-muted">
          The owner has no admin above them: use the owner reset command from your computer (see the README).
        </p>
        <Link href="/login" className="mt-5 inline-flex items-center gap-1.5 text-sm text-accent-400 underline-offset-4 hover:underline">
          <ArrowLeft className="size-4" aria-hidden /> Back to sign in
        </Link>
      </div>
    </main>
  );
}
