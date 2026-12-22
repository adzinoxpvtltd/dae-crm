import Link from "next/link";
import { Logo } from "@/components/Logo";

export default function NotFound() {
  return (
    <main className="relative grid min-h-screen place-items-center px-6 py-12">
      <div className="page-enter w-full max-w-md">
        <div className="border-b border-line-soft pb-6"><Logo width={84} /></div>
        <p className="eyebrow mt-8">Error 404</p>
        <h1 className="display mt-3 text-4xl leading-tight sm:text-5xl">Page not found</h1>
        <p className="mt-4 border-b border-line-soft pb-6 text-sm leading-relaxed text-muted">
          The page does not exist, or you do not have access to it.
        </p>
        <Link href="/dashboard" className="btn-primary mt-6">Back to dashboard</Link>
      </div>
    </main>
  );
}
