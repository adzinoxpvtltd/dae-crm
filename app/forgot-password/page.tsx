import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/Logo";
import { ActionForm } from "@/components/ActionForm";
import { Field } from "@/components/ui";
import { requestPasswordResetAction } from "./actions";

export const metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden px-4 py-12">
      <div aria-hidden className="float-slow pointer-events-none absolute -top-32 left-1/2 size-[520px] -translate-x-1/2 rounded-full bg-accent-500/20 blur-[120px]" />
      <div className="page-enter relative w-full max-w-sm">
        <div className="mb-8 flex justify-center"><Logo stacked /></div>
        <h1 className="text-3xl font-extrabold tracking-tight text-strong">Forgot your password?</h1>
        <p className="mb-6 mt-1 text-sm text-muted">
          Enter your email. Your admin gets a notice and sends you a link that works for one hour.
        </p>
        <div className="card p-6 sm:p-7">
          <ActionForm action={requestPasswordResetAction} submitLabel="Request reset link">
            <Field label="Email" htmlFor="email">
              <input id="email" name="email" type="email" autoComplete="username" required className="input" />
            </Field>
          </ActionForm>
        </div>
        <p className="mt-4 text-center text-xs text-muted">
          The owner has no admin above them: use the owner reset command from your computer (see the README).
        </p>
        <Link href="/login" className="mt-6 flex items-center justify-center gap-1.5 text-sm text-accent-400 hover:underline">
          <ArrowLeft className="size-4" aria-hidden /> Back to sign in
        </Link>
      </div>
    </main>
  );
}
