import Link from "next/link";
import { History, ShieldCheck } from "lucide-react";
import { requireManager } from "@/lib/auth";
import { listAudit, listSettings } from "@/lib/db";
import { AUTOMATIONS, automationById, automationState, settingKey, type AutomationStatus } from "@/lib/intel/automations";
import { automationInput, evaluate } from "@/lib/intel/run";
import { formatDateTime } from "@/lib/utils";
import { ConfirmForm } from "@/components/ConfirmForm";
import { Empty, ErrorBanner, PageHeader, SectionTitle } from "@/components/ui";
import { actionLabel } from "../activity/labels";
import { decideProposalAction, runAutomationAction, setAutomationAction } from "./actions";

export const metadata = { title: "Automations" };

const STATUS: Record<AutomationStatus, string> = {
  Draft: "border-line bg-ink-700/60 text-muted",
  Disabled: "border-line bg-ink-700/60 text-muted",
  Active: "border-ok/40 bg-ok/10 text-ok",
  Running: "border-info/40 bg-info/10 text-info",
  Completed: "border-ok/40 bg-ok/10 text-ok",
  Failed: "border-bad/40 bg-bad/10 text-bad",
  "Awaiting approval": "border-warn/40 bg-warn/10 text-warn",
};

export default async function AutomationsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const user = await requireManager();
  const [saved, log, input] = await Promise.all([listSettings(), listAudit(), automationInput(user)]);
  const rows = await Promise.all(AUTOMATIONS.map(async (def) => {
    const flag = saved[settingKey(def.id)];
    const proposals = flag === "on" ? await evaluate(def, user, input) : [];
    return { def, flag, proposals, state: automationState(def.id, flag, log, proposals.length) };
  }));
  const history = log.filter((a) => a.action.startsWith("automation.") && a.action !== "automation.run_started").slice(0, 20);

  return (
    <>
      <PageHeader title="Automations" subtitle="Checks that prepare work for you. You approve; they never send." />
      <ErrorBanner message={sp.error} />
      <p className="card mb-6 flex items-start gap-3 text-sm text-muted">
        <ShieldCheck className="size-5 shrink-0 text-accent-400" aria-hidden />
        There is no background scheduler: an automation is checked when you open this page or press Run now. None of them sends messages, moves money, changes records or deletes anything.
      </p>

      <ul className="space-y-5">
        {rows.map(({ def, flag, proposals, state }) => (
          <li key={def.id} className="card">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1 basis-64">
                <h2 className="display text-lg">{def.name}</h2>
                <dl className="mt-2 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
                  <dt className="text-muted">Trigger</dt><dd className="text-strong">{def.trigger}</dd>
                  <dt className="text-muted">Condition</dt><dd className="text-strong">{def.conditions}</dd>
                  <dt className="text-muted">Action</dt><dd className="text-strong">{def.action}</dd>
                  <dt className="text-muted">Permission</dt><dd className="text-strong">{def.permission}</dd>
                  <dt className="text-muted">Last run</dt>
                  <dd className="text-strong">{state.lastRun ? `${formatDateTime(state.lastRun.at)}, ${state.lastRun.action === "automation.run_failed" ? "failed" : state.lastRun.detail}` : "Not run yet"}</dd>
                </dl>
              </div>
              <div className="flex flex-col items-end gap-3">
                <span className={`badge ${STATUS[state.status]}`}>{state.status}</span>
                <div className="flex flex-wrap justify-end gap-2">
                  {flag === "on" && (
                    <form action={runAutomationAction}>
                      <input type="hidden" name="id" value={def.id} />
                      <button className="btn-ghost" type="submit">Run now</button>
                    </form>
                  )}
                  <form action={setAutomationAction}>
                    <input type="hidden" name="id" value={def.id} />
                    <input type="hidden" name="enabled" value={flag === "on" ? "off" : "on"} />
                    <button className={flag === "on" ? "btn-ghost" : "btn-primary"} type="submit">{flag === "on" ? "Switch off" : "Switch on"}</button>
                  </form>
                </div>
              </div>
            </div>

            {proposals.length > 0 && (
              <ul className="mt-4 divide-y divide-line-soft border-t border-line-soft">
                {proposals.map((p) => (
                  <li key={p.key} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0 flex-1 basis-56">
                      <Link href={p.href} className="font-semibold text-strong hover:underline">{p.title}</Link>
                      <p className="text-sm text-muted">{p.detail}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {p.kind === "create-reminder" ? (
                        <ConfirmForm action={decideProposalAction} label="Approve" className="btn-primary" tone="confirm" title="Create this reminder?" confirmMessage={`A reminder for ${p.title} will be created and will wait for approval. Nothing is sent.`}>
                          <input type="hidden" name="id" value={def.id} />
                          <input type="hidden" name="key" value={p.key} />
                          <input type="hidden" name="decision" value="approve" />
                        </ConfirmForm>
                      ) : <Link href={p.href} className="btn-ghost">Open</Link>}
                      <form action={decideProposalAction}>
                        <input type="hidden" name="id" value={def.id} />
                        <input type="hidden" name="key" value={p.key} />
                        <input type="hidden" name="decision" value="dismiss" />
                        <button className="btn-ghost" type="submit" aria-label={`Dismiss ${p.title}`}>Dismiss</button>
                      </form>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>

      <section aria-labelledby="history-title" className="mt-10">
        <SectionTitle icon={History} id="history-title" title="Execution history" />
        {history.length === 0 ? <div className="card"><Empty title="No history yet" /></div> : (
          <ul className="card divide-y divide-line-soft text-sm">
            {history.map((a) => (
              <li key={a.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span className="text-strong">{actionLabel(a.action)}: {automationById(a.entityId)?.name ?? automationById(a.detail)?.name ?? a.entityId}</span>
                <span className="text-xs text-muted">{a.userName}, {formatDateTime(a.at)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
