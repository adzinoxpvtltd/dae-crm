import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { ActionForm } from "@/components/ActionForm";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Field } from "@/components/ui";
import { loginAction } from "./actions";
import { PasswordInput } from "@/components/PasswordInput";
import { LoginMotion } from "@/components/LoginMotion";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in" };

const LEDGER = [
  { term: "Course fees", detail: "Monthly plans and the payments received against them." },
  { term: "Due dates", detail: "Who is due soon and who is overdue." },
  { term: "Invoices", detail: "Numbered invoices with GST and UPI details." },
  { term: "Reminders", detail: "WhatsApp messages, approved before they are sent." },
];

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/dashboard");
  return (
    <main className="relative grid min-h-screen content-start lg:grid-cols-[1.15fr_1fr] lg:content-stretch">
      <div className="absolute right-4 top-4 z-10"><ThemeToggle /></div>

      <section className="relative isolate flex min-w-0 flex-col border-b border-line-soft px-6 pb-7 pt-5 sm:px-10 lg:justify-between lg:gap-12 lg:border-b-0 lg:border-r lg:bg-ink-900 lg:p-12 xl:p-16">
        <div className="flex min-h-10 items-center pr-12"><Logo width={84} /></div>

        <div className="page-enter mt-8 max-w-xl lg:mt-0">
          <p className="eyebrow">Meta Ads Course · Monthly plan</p>
          <h1 className="display mt-3 text-3xl leading-[1.12] sm:text-4xl lg:mt-5 lg:text-5xl xl:text-6xl">
            Every fee and due date, <em className="text-accent-400">accounted for.</em>
          </h1>
          <p className="mt-5 hidden max-w-md text-base leading-relaxed text-muted lg:block">
            Track course fees, due dates, invoices and reminders for Digital Ads Expert.
          </p>
          <dl className="mt-10 hidden border-t border-line-soft lg:block">
            {LEDGER.map(({ term, detail }) => (
              <div key={term} className="grid grid-cols-[8.5rem_1fr] gap-4 border-b border-line-soft py-3.5">
                <dt className="display text-base">{term}</dt>
                <dd className="text-sm leading-relaxed text-muted">{detail}</dd>
              </div>
            ))}
          </dl>
        </div>

        <p className="hidden text-xs text-muted lg:block">Access is by invitation only.</p>
        <LoginMotion />
      </section>

      <section className="flex min-w-0 items-start justify-center px-6 py-10 sm:px-10 lg:items-center lg:py-20">
        <div className="page-enter w-full max-w-sm">
          <h2 className="display text-2xl sm:text-3xl">Sign in</h2>
          <p className="mt-2 border-b border-line-soft pb-5 text-sm text-muted">Use the account your admin created for you.</p>
          <div className="pt-6">
            <ActionForm action={loginAction} submitLabel="Sign in" className="space-y-4 [&_button[type=submit]]:w-full">
              <Field label="Email" htmlFor="email">
                <input id="email" name="email" type="email" autoComplete="username" required className="input" />
              </Field>
              <Field label="Password" htmlFor="password">
                <PasswordInput id="password" name="password" autoComplete="current-password" required />
              </Field>
            </ActionForm>
          </div>
          <p className="mt-5 text-center text-sm">
            <Link href="/forgot-password" className="text-accent-400 underline-offset-4 hover:underline">Forgot your password?</Link>
          </p>
          <p className="mt-8 border-t border-line-soft pt-4 text-center text-xs text-muted lg:hidden">Access is by invitation only.</p>
        </div>
      </section>
    </main>
  );
}
