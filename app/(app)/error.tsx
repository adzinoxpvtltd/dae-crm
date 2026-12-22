"use client";

import { useEffect } from "react";

/** A failed page keeps the sidebar and header, so the user can go somewhere else. */
export default function WorkspaceError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="card mx-auto mt-10 max-w-lg p-8">
      <p className="eyebrow">Error</p>
      <h1 className="display mt-3 text-2xl">This page could not load</h1>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        This is usually a temporary connection problem with the database. If you were saving something, check whether it was saved before trying again.
      </p>
      <button type="button" onClick={() => retry()} className="btn-primary mt-6">Try again</button>
    </div>
  );
}
