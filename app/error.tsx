"use client";

import { useEffect } from "react";
import { Logo } from "@/components/Logo";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="relative grid min-h-screen place-items-center px-6 py-12">
      <div className="page-enter w-full max-w-md">
        <div className="border-b border-line-soft pb-6"><Logo width={84} /></div>
        <p className="eyebrow mt-8">Error</p>
        <h1 className="display mt-3 text-4xl leading-tight sm:text-5xl">Something went wrong</h1>
        <p className="mt-4 border-b border-line-soft pb-6 text-sm leading-relaxed text-muted">
          The page could not load. This is usually a temporary connection problem with the database. Try again in a moment.
        </p>
        <button type="button" onClick={() => retry()} className="btn-primary mt-6">Try again</button>
      </div>
    </main>
  );
}
