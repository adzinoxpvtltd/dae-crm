"use client";

import { useActionState, useState } from "react";
import { Copy, Loader2, Send, Sparkles } from "lucide-react";
import { ActionForm } from "@/components/ActionForm";
import { useToast } from "@/components/Toast";
import { whatsappUrl } from "@/lib/utils";
import { requestReminderAction } from "../reminders/actions";
import { draftMessageAction, summarizeInsightsAction, type DraftState, type SummaryState } from "./actions";

function Spinner({ pending }: { pending: boolean }) {
  return pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null;
}

export function DraftStudio({
  clients, purposes, languages, aiReady, defaults,
}: {
  clients: { id: string; name: string }[];
  purposes: Record<string, string>;
  languages: Record<string, string>;
  aiReady: boolean;
  defaults: { clientId: string; purpose: string };
}) {
  const [state, action, pending] = useActionState<DraftState, FormData>(draftMessageAction, {});
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <form action={action} className="card space-y-4" key={`${defaults.clientId}:${defaults.purpose}`}>
        <div>
          <label className="label" htmlFor="draft-client">Client</label>
          <select id="draft-client" name="clientId" className="input" defaultValue={defaults.clientId} required>
            <option value="">Choose a client</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="draft-purpose">Message type</label>
            <select id="draft-purpose" name="purpose" className="input" defaultValue={defaults.purpose}>
              {Object.entries(purposes).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="draft-language">Language</label>
            <select id="draft-language" name="language" className="input">
              {Object.entries(languages).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
        </div>
        {aiReady && (
          <div>
            <label className="label" htmlFor="draft-instruction">Wording wish for AI (optional)</label>
            <input id="draft-instruction" name="instruction" maxLength={300} className="input" placeholder="For example: shorter and warmer" />
            <p className="mt-1 text-xs text-muted">Sent to the AI provider. Do not type client names or details here.</p>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <button type="submit" name="mode" value="template" className="btn-ghost" disabled={pending}>Use template</button>
          {aiReady && (
            <button type="submit" name="mode" value="ai" className="btn-primary" disabled={pending}>
              <Spinner pending={pending} /><Sparkles className="size-4" aria-hidden /> Draft with AI
            </button>
          )}
        </div>
        {state.error && <p role="alert" className="text-sm text-bad">{state.error}</p>}
      </form>
      <div className="card" aria-live="polite">
        {state.notice && <p className="mb-3 rounded-xl border border-warn/40 bg-warn/10 px-3.5 py-2.5 text-sm text-warn">{state.notice}</p>}
        {state.draft ? <Draft key={state.draft.id} draft={state.draft} /> : (
          <p className="text-sm text-muted">The draft appears here for you to read and edit. Nothing is sent from this page.</p>
        )}
      </div>
    </div>
  );
}

function Draft({ draft }: { draft: NonNullable<DraftState["draft"]> }) {
  const [text, setText] = useState(draft.text);
  const { toast } = useToast();
  const reminder = draft.purpose === "payment_reminder";
  const wa = whatsappUrl(draft.mobile, text);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast("Message copied", "success");
    } catch {
      toast("Could not copy. Select the text and copy it.", "error");
    }
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`badge ${draft.source === "ai" ? "border-violet/40 bg-violet/10 text-violet" : "border-line bg-ink-700/60 text-muted"}`}>
          {draft.source === "ai" ? "AI-generated, review it" : "Standard template"}
        </span>
        <span className="text-xs text-muted">For {draft.clientName}</span>
      </div>
      <label className="sr-only" htmlFor="draft-text">Message</label>
      <textarea id="draft-text" className="input min-h-48" maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />
      {reminder ? (
        // Payment reminders keep the existing approval flow: no direct WhatsApp link from here.
        <ActionForm action={requestReminderAction} submitLabel="Submit as reminder">
          <input type="hidden" name="clientId" value={draft.clientId} />
          <input type="hidden" name="message" value={text} />
          <p className="text-xs text-muted">Goes to the reminder approval queue. Staff and admin requests need approval before sending.</p>
        </ActionForm>
      ) : (
        <div className="flex flex-wrap gap-2">
          {wa && <a className="btn-primary" href={wa} target="_blank" rel="noopener noreferrer"><Send className="size-4" aria-hidden /> Open in WhatsApp</a>}
          <button type="button" className="btn-ghost" onClick={copy}><Copy className="size-4" aria-hidden /> Copy</button>
        </div>
      )}
    </div>
  );
}

export function AiSummary() {
  const [state, action, pending] = useActionState<SummaryState>(summarizeInsightsAction, {});
  return (
    <div className="card mb-5">
      <form action={action} className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-sm text-muted">Ask AI to put the observations below into words. It gets their totals and counts, never client names.</p>
        <button type="submit" className="btn-ghost" disabled={pending}><Spinner pending={pending} /><Sparkles className="size-4" aria-hidden /> {pending ? "Asking..." : "Summarise with AI"}</button>
      </form>
      <div aria-live="polite">
        {state.error && <p role="alert" className="mt-3 text-sm text-bad">{state.error}</p>}
        {state.summary && (
          <div className="mt-4 border-t border-line-soft pt-4">
            <span className="badge border-violet/40 bg-violet/10 text-violet">AI interpretation, check against the figures</span>
            <p className="mt-3 text-sm text-strong">{state.summary}</p>
            {!!state.priorities?.length && (
              <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-muted">
                {state.priorities.map((p) => <li key={p.title}><span className="font-semibold text-strong">{p.title}.</span> {p.why}</li>)}
              </ol>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
