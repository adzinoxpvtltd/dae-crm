"use client";

import { useEffect } from "react";
import { Logo } from "@/components/Logo";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden px-4 text-center">
      <div aria-hidden className="float-slow pointer-events-none absolute left-1/2 top-1/4 size-[520px] -translate-x-1/2 rounded-full bg-bad/15 blur-[120px]" />
      <div className="relative flex flex-col items-center">
        <div className="mb-8 flex justify-center"><Logo /></div>
        <h1 className="text-2xl font-extrabold tracking-tight text-strong">Something went wrong</h1>
        <p className="mt-2 max-w-sm text-sm text-muted">
          The page could not load. This is usually a temporary connection problem with the database. Try again in a moment.
        </p>
        <button type="button" onClick={() => retry()} className="btn-primary mt-6">Try again</button>
      </div>
    </main>
  );
}
