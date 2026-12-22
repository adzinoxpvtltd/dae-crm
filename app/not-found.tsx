import Link from "next/link";
import { Logo } from "@/components/Logo";

export default function NotFound() {
  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden px-4 text-center">
      <div aria-hidden className="float-slow pointer-events-none absolute left-1/2 top-1/4 size-[520px] -translate-x-1/2 rounded-full bg-accent-500/20 blur-[120px]" />
      <div className="relative">
        <div className="mb-8 flex justify-center"><Logo /></div>
        <p className="text-gradient text-8xl font-extrabold tracking-tighter sm:text-9xl">404</p>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-strong">Page not found</h1>
        <p className="mt-2 text-sm text-muted">The page does not exist, or you do not have access to it.</p>
        <Link href="/dashboard" className="btn-primary mt-6">Back to dashboard</Link>
      </div>
    </main>
  );
}
