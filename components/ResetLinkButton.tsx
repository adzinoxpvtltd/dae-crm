"use client";

import { startTransition, useActionState, useState } from "react";
import { Check, Copy, KeyRound, Loader2 } from "lucide-react";
import type { LinkState } from "@/lib/errors";

/** Creates a one-hour reset link and lets the admin copy it to send over WhatsApp. */
export function ResetLinkButton({
  action,
  label = "Create reset link",
}: {
  action: (prev: LinkState, fd: FormData) => Promise<LinkState>;
  label?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const [copied, setCopied] = useState(false);

  async function copy() {
    if (!state.link) return;
    try {
      await navigator.clipboard.writeText(state.link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: the link is still selectable in the box */
    }
  }

  return (
    <div className="space-y-2">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setCopied(false);
          startTransition(() => formAction(new FormData()));
        }}
      >
        <button type="submit" disabled={pending} className="btn-ghost max-sm:min-h-11">
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <KeyRound className="size-4" aria-hidden />} {label}
        </button>
      </form>
      {state.error && <p role="alert" className="text-sm text-bad">{state.error}</p>}
      {state.link && (
        <div className="rounded-xl border border-line bg-ink-900 p-3">
          <p className="mb-2 text-xs text-muted">Send this link to the user. It works once and expires in 1 hour.</p>
          <div className="flex gap-2">
            <input readOnly value={state.link} onFocus={(e) => e.currentTarget.select()} aria-label="Reset link" className="input h-11 min-w-0 py-0 text-xs sm:h-9" />
            <button type="button" onClick={copy} className="btn-primary h-11 min-h-9 shrink-0 px-3 sm:h-9">
              {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />} {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
