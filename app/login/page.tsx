import { redirect } from "next/navigation";
import { BarChart3, BellRing, ShieldCheck, Sparkles } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { ActionForm } from "@/components/ActionForm";
import { Logo } from "@/components/Logo";
import { ParticleField } from "@/components/Motion";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Field } from "@/components/ui";
import { loginAction } from "./actions";
import { PasswordInput } from "@/components/PasswordInput";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in" };

const POINTS = [
  { icon: BarChart3, title: "Every rupee tracked", text: "Monthly billing, UPI payments and month-wise revenue in one place." },
  { icon: BellRing, title: "Approved reminders", text: "WhatsApp reminders go out only after your approval." },
  { icon: ShieldCheck, title: "Private and secure", text: "Role-based access for owner, admin and staff." },
];

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/dashboard");
  return (
    <main className="grid min-h-screen lg:grid-cols-[1.15fr_1fr]">
      <section className="relative hidden overflow-hidden bg-[#05070f] p-12 text-white lg:flex lg:flex-col lg:justify-between lg:gap-10 xl:p-16">
        <div aria-hidden className="float-slow absolute -right-32 -top-32 size-[560px] rounded-full bg-[#4c63ff]/35 blur-[120px]" />
        <div aria-hidden className="float-slow absolute -bottom-40 -left-24 size-[520px] rounded-full bg-[#8b5cf6]/30 blur-[120px]" style={{ animationDelay: "-6s" }} />
        <div aria-hidden className="float-slow absolute left-1/3 top-1/2 size-80 rounded-full bg-[#22d3ee]/15 blur-[110px]" style={{ animationDelay: "-3s" }} />
        <div aria-hidden className="absolute inset-0 opacity-[0.35] [background-image:linear-gradient(rgb(255_255_255/0.06)_1px,transparent_1px),linear-gradient(90deg,rgb(255_255_255/0.06)_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(ellipse_at_30%_40%,#000,transparent_72%)]" />

        <ParticleField className="opacity-70" />

        <div className="relative"><Logo width={96} /></div>

        <div className="relative max-w-xl">
          <p className="eyebrow mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[#a5b4fc] backdrop-blur">
            <Sparkles className="size-3.5" aria-hidden /> Agency command center
          </p>
          <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight xl:text-5xl 2xl:text-6xl">
            Run your ads agency <span className="text-gradient">with clarity.</span>
          </h1>
          <p className="mt-5 max-w-md text-base leading-relaxed text-[#aab6d6]">Clients, payments, due dates and reminders for Digital Ads Expert, all in one beautifully simple workspace.</p>

          <div className="float-y-slow relative mt-8 max-w-md">
            <div aria-hidden className="absolute -inset-px rounded-3xl bg-gradient-to-br from-white/25 via-white/5 to-[#8b5cf6]/40" />
            <div aria-hidden className="pointer-events-none absolute -right-3 -top-7 z-10 hidden h-12 w-72 xl:block">
              {[
                ["bg-[#3ddba7]", "Payment received", "UPI · just now"],
                ["bg-[#7dd3fc]", "Reminder approved", "WhatsApp ready to send"],
                ["bg-[#a78bfa]", "New client added", "Monthly plan started"],
              ].map(([dot, t, d], i) => (
                <div key={t} className="absolute right-0 top-0 flex w-64 items-center gap-3 rounded-2xl border border-white/15 bg-[#10183a]/90 px-4 py-2.5 shadow-[0_18px_40px_-12px_rgb(0_0_0/0.7)] backdrop-blur-xl opacity-0" style={{ animation: "notif 12s ease-in-out infinite", animationDelay: `${i * 4}s` }}>
                  <span className={`size-2.5 shrink-0 rounded-full ${dot} shadow-[0_0_12px_currentColor]`} />
                  <div className="min-w-0"><p className="text-xs font-bold text-white">{t}</p><p className="text-[11px] text-[#9fb0d6]">{d}</p></div>
                </div>
              ))}
            </div>
            <div className="relative rounded-3xl bg-[#0b1226]/90 p-5 backdrop-blur-xl">
              <div className="flex items-center justify-between text-xs text-[#8b9ab8]">
                <span className="font-semibold uppercase tracking-[0.12em]">Monthly collection</span>
                <span className="rounded-full bg-[#3ddba7]/15 px-2 py-0.5 font-bold text-[#3ddba7]">Live</span>
              </div>
              <p className="mt-2 text-2xl font-extrabold tracking-tight">Every payment, at a glance</p>
              <svg viewBox="0 0 320 70" preserveAspectRatio="none" className="mt-3 h-16 w-full" aria-hidden>
                <defs>
                  <linearGradient id="lg-a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4c63ff" stopOpacity="0.55" /><stop offset="1" stopColor="#4c63ff" stopOpacity="0" /></linearGradient>
                  <linearGradient id="lg-l" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#22d3ee" /><stop offset="1" stopColor="#a78bfa" /></linearGradient>
                </defs>
                <path d="M0 58 C40 54 60 40 100 42 S170 20 210 24 S280 6 320 8 L320 70 L0 70Z" fill="url(#lg-a)" />
                <path d="M0 58 C40 54 60 40 100 42 S170 20 210 24 S280 6 320 8" fill="none" stroke="url(#lg-l)" strokeWidth="2.5" strokeLinecap="round" pathLength="1" strokeDasharray="1" style={{ animation: "loop-draw 6s ease-in-out infinite" }} />
                <circle r="4" fill="#fff" style={{ offsetPath: "path('M0 58 C40 54 60 40 100 42 S170 20 210 24 S280 6 320 8')", animation: "dot-run 6s ease-in-out infinite" } as React.CSSProperties} />
              </svg>
              <div className="mt-3 flex gap-2">
                {["UPI", "Bank", "Cash"].map((t) => (
                  <span key={t} className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-[#c3ccff]">{t}</span>
                ))}
              </div>
            </div>
          </div>

          <ul className="mt-10 grid gap-4 sm:grid-cols-3 [@media(max-height:960px)]:hidden">
            {POINTS.map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <span className="mb-3 grid size-10 place-items-center rounded-xl border border-white/10 bg-white/5 text-[#a5b4fc]"><Icon className="size-5" aria-hidden /></span>
                <p className="text-sm font-bold">{title}</p>
                <p className="mt-1 text-xs leading-relaxed text-[#8b9ab8]">{text}</p>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-[#6f7da0]">Access is by invitation only.</p>
      </section>

      <section className="relative flex items-center justify-center overflow-hidden px-4 py-12">
        <div aria-hidden className="pointer-events-none absolute -right-24 top-1/4 size-80 rounded-full bg-accent-500/10 blur-[100px]" />
        <div className="absolute right-4 top-4"><ThemeToggle /></div>
        <div className="page-enter relative w-full max-w-sm">
          <div className="mb-8 flex justify-center lg:hidden"><Logo stacked /></div>
          <h2 className="text-3xl font-extrabold tracking-tight text-strong">Welcome back</h2>
          <p className="mb-7 mt-2 text-sm text-muted">Sign in to your CRM account</p>
          <div className="card p-6 sm:p-7">
            <ActionForm action={loginAction} submitLabel="Sign in">
              <Field label="Email" htmlFor="email">
                <input id="email" name="email" type="email" autoComplete="username" required className="input" />
              </Field>
              <Field label="Password" htmlFor="password">
                <PasswordInput id="password" name="password" autoComplete="current-password" required />
              </Field>
            </ActionForm>
          </div>
          <p className="mt-4 text-center text-sm"><a href="/forgot-password" className="text-accent-400 hover:underline">Forgot your password?</a></p>
        </div>
      </section>
    </main>
  );
}
