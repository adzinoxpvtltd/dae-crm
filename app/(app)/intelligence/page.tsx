import Link from "next/link";
import { AlertTriangle, Bot, CalendarClock, History, IndianRupee, Lightbulb, PenLine, UserRound, Workflow } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { listAudit } from "@/lib/db";
import { readAiConfig } from "@/lib/intel/ai/config";
import { LANGUAGES, PURPOSES } from "@/lib/intel/ai/tasks";
import { visibleData } from "@/lib/intel/data";
import {
  anomalies, buildInsights, clientIntelligence, followUps, receivedPayments, monthToDate, monthlyCollections, summaries, type Insight,
} from "@/lib/intel/insights";
import { groupBy, limitCounts, totals, usageRows } from "@/lib/intel/usage";
import { isManager } from "@/lib/permissions";
import { dateIST, formatDate, formatDateTime, formatINR, formatMonth, monthIST, round2, todayIST } from "@/lib/utils";
import { GroupedBars } from "@/components/Charts";
import { Badge, Empty, PageHeader, SectionTitle } from "@/components/ui";
import { AiSummary, DraftStudio } from "./panels";

export const metadata = { title: "Intelligence" };

const TONE: Record<Insight["tone"], string> = { warn: "text-warn", good: "text-ok", info: "text-info" };

function Source({ kind }: { kind: "record" | "calc" | "advice" }) {
  const label = { record: "Verified CRM records", calc: "Calculated from CRM records", advice: "Suggestion, you decide" }[kind];
  return <span className="badge border-line bg-ink-700/60 text-muted">{label}</span>;
}

function InsightCard({ i }: { i: Insight }) {
  return (
    <article className="card flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <h3 className="display text-lg leading-6"><span className={`mr-2 inline-block size-2 rounded-full bg-current ${TONE[i.tone]}`} aria-hidden />{i.title}</h3>
      </div>
      <p className="text-sm text-muted">{i.explanation}</p>
      <dl className="divide-y divide-line-soft border-y border-line-soft text-sm">
        {i.data.map((d) => (
          <div key={`${d.label}${d.value}`} className="flex justify-between gap-4 py-1.5">
            <dt className="min-w-0 truncate capitalize text-muted">{d.href ? <Link className="hover:text-strong hover:underline" href={d.href}>{d.label}</Link> : d.label}</dt>
            <dd className="text-right font-semibold tabular-nums text-strong">{d.value}</dd>
          </div>
        ))}
      </dl>
      <details className="text-xs text-muted">
        <summary className="cursor-pointer font-semibold hover:text-strong">How this was worked out</summary>
        <p className="mt-2"><strong>Period:</strong> {i.period}</p>
        <p className="mt-1"><strong>Calculation:</strong> {i.method}</p>
        <p className="mt-1"><strong>Limitations:</strong> {i.limitations}</p>
      </details>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
        <Source kind="calc" />
        <Link href={i.action.href} className="btn-ghost">{i.action.label}</Link>
      </div>
    </article>
  );
}

export default async function IntelligencePage({ searchParams }: { searchParams: Promise<{ client?: string; purpose?: string }> }) {
  const sp = await searchParams;
  const user = await requireUser();
  const manager = isManager(user);
  const [data, log] = await Promise.all([visibleData(user), listAudit()]);
  const today = todayIST();
  const ai = readAiConfig();

  const insights = manager ? buildInsights(data, today) : [];
  const follow = followUps(data, today);
  const selected = data.clients.find((c) => c.id === sp.client);
  const intel = selected ? clientIntelligence(selected, data, today) : null;
  const sortedClients = [...data.clients].filter((c) => c.status !== "archived").sort((a, b) => a.name.localeCompare(b.name));
  const purpose = sp.purpose && Object.hasOwn(PURPOSES, sp.purpose) ? sp.purpose : "payment_reminder";

  // Financial view (managers): the same calculation functions as the dashboard and reports.
  const months = manager ? monthlyCollections(data, 6) : [];
  const mtd = manager ? monthToDate(data, today) : null;
  const sums = manager ? summaries(data, today) : [];
  const states = (["Overdue", "Partial", "Unpaid", "Paid"] as const).map((st) => {
    const rows = sums.filter((x) => x.s.state === st && x.c.status !== "lead");
    return { st, count: rows.length, outstanding: round2(rows.reduce((a, x) => a + x.s.outstanding, 0)) };
  });
  const thisMonth = receivedPayments(data).filter((p) => monthIST(p.paidAt) === today.slice(0, 7));
  const methods = [...new Set(thisMonth.map((p) => p.method))].map((m) => ({ m, amount: round2(thisMonth.filter((p) => p.method === m).reduce((a, p) => a + p.amount, 0)) }));
  const flags = manager ? anomalies(data, today) : [];
  const invoices = [...thisMonth].filter((p) => p.invoiceNo).sort((a, b) => b.paidAt.localeCompare(a.paidAt)).slice(0, 5);

  const usage = usageRows(log).filter((r) => manager || r.userId === user.id);
  const monthUsage = usage.filter((r) => dateIST(r.at).startsWith(today.slice(0, 7)));
  const t = totals(monthUsage);
  const counts = limitCounts(log, user.id, today);

  const sections = [
    ...(manager ? [["insights", "Insights"], ["finance", "Financial"]] : []),
    ["follow-ups", "Follow-ups"], ["client", "Client view"], ["drafts", "Message drafts"], ["activity", "AI activity"],
  ];

  return (
    <>
      <PageHeader
        title="Intelligence"
        subtitle={manager ? `What your records say, as of ${formatDate(today)}` : `Your clients, as of ${formatDate(today)}`}
        actions={manager ? <Link href="/automations" className="btn-ghost"><Workflow className="size-4" aria-hidden /> Automations</Link> : undefined}
      />

      <nav aria-label="Sections" className="mb-6 flex flex-wrap gap-2">
        {sections.map(([id, label]) => <a key={id} href={`#${id}`} className="btn-ghost">{label}</a>)}
      </nav>

      <div className="card mb-8 flex flex-wrap items-center gap-3 text-sm">
        <Bot className="size-5 text-accent-400" aria-hidden />
        {ai.config ? (
          <p className="min-w-0 flex-1 text-muted">AI is configured: <strong className="text-strong">{ai.config.model}</strong> from Anthropic. AI only words messages and summaries. All figures come from the CRM. Your limit today: {counts.userToday} of {ai.config.dailyPerUser} used.</p>
        ) : (
          <p className="min-w-0 flex-1 text-muted"><strong className="text-strong">AI is not configured.</strong> {manager ? ai.reason : ""} Insights, follow-ups, templates and automations work without it.</p>
        )}
      </div>

      {manager && (
        <section aria-labelledby="insights-title" id="insights" className="mb-10 scroll-mt-20">
          <SectionTitle icon={Lightbulb} id="insights-title" title="Business insights" hint="Shown only when the records are enough to support them." />
          {ai.config && insights.length > 0 && <AiSummary />}
          {insights.length === 0
            ? <div className="card"><Empty title="Not enough data yet" hint="Insights appear once there are enough payments and clients to compare." /></div>
            : <div className="grid gap-5 lg:grid-cols-2">{insights.map((i) => <InsightCard key={i.id} i={i} />)}</div>}
        </section>
      )}

      {manager && (
        <section aria-labelledby="finance-title" id="finance" className="mb-10 scroll-mt-20">
          <SectionTitle icon={IndianRupee} id="finance-title" title="Financial view" hint="Calculated by the CRM. No forecasts are made." />
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="card">
              <h3 className="mb-3 font-semibold text-strong">Billed and received, last six months</h3>
              {months.some((m) => m.expected > 0 || m.received > 0)
                ? <GroupedBars title="Fees falling due and payments received by month" data={months.map((m) => ({ label: formatMonth(m.month).slice(0, 3), full: formatMonth(m.month), expected: m.expected, received: m.received }))} />
                : <p className="text-sm text-muted">No billing or payments in this period.</p>}
              <p className="mt-3 text-sm text-muted">
                {mtd ? `This month to day ${mtd.day}: ${formatINR(mtd.now)}. Same days of ${formatMonth(mtd.prev)}: ${formatINR(mtd.before)}.` : "No comparable payments in the same days of last month."}
              </p>
            </div>
            <div className="card">
              <h3 className="mb-3 font-semibold text-strong">Payment status today</h3>
              <ul className="divide-y divide-line-soft text-sm">
                {states.map((s) => (
                  <li key={s.st} className="flex items-center justify-between gap-3 py-2">
                    <Badge value={s.st} />
                    <span className="text-muted">{s.count} client(s)</span>
                    <span className="ml-auto font-semibold tabular-nums text-strong">{formatINR(s.outstanding)} due</span>
                  </li>
                ))}
              </ul>
              <h3 className="mb-2 mt-5 font-semibold text-strong">Received this month by method</h3>
              {methods.length === 0 ? <p className="text-sm text-muted">No payments this month.</p> : (
                <ul className="text-sm">{methods.map((m) => <li key={m.m} className="flex justify-between py-1"><span className="text-muted">{m.m}</span><span className="tabular-nums text-strong">{formatINR(m.amount)}</span></li>)}</ul>
              )}
            </div>
            <div className="card">
              <h3 className="mb-3 font-semibold text-strong">Latest invoices this month</h3>
              {invoices.length === 0 ? <p className="text-sm text-muted">No invoices this month.</p> : (
                <ul className="divide-y divide-line-soft text-sm">
                  {invoices.map((p) => (
                    <li key={p.id} className="flex justify-between gap-3 py-2">
                      <Link href={`/payments/${encodeURIComponent(p.id)}/receipt`} className="min-w-0 truncate text-strong hover:underline">{p.invoiceNo}, {p.clientName}</Link>
                      <span className="tabular-nums">{formatINR(p.amount)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="card">
              <h3 className="mb-3 flex items-center gap-2 font-semibold text-strong"><AlertTriangle className="size-4 text-warn" aria-hidden /> Worth a second look</h3>
              {flags.length === 0 ? <p className="text-sm text-muted">No same-day duplicates or voided payments in the last 30 days.</p> : (
                <ul className="space-y-3 text-sm">
                  {flags.map((f) => <li key={f.id}><Link href={f.href} className="font-semibold text-strong hover:underline">{f.title}</Link><p className="text-muted">{f.detail}</p></li>)}
                </ul>
              )}
            </div>
          </div>
        </section>
      )}

      <section aria-labelledby="follow-title" id="follow-ups" className="mb-10 scroll-mt-20">
        <SectionTitle icon={CalendarClock} id="follow-title" title="Follow-ups" hint="Overdue, due within 7 days, and notes that have come due." />
        {follow.length === 0 ? <div className="card"><Empty title="Nothing to follow up" /></div> : (
          <ul className="card divide-y divide-line-soft">
            {follow.slice(0, 25).map((f) => (
              <li key={f.key} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0 flex-1 basis-56">
                  <Link href={`/clients/${encodeURIComponent(f.clientId)}`} className="font-semibold text-strong hover:underline">{f.name}</Link>
                  <p className="text-sm text-muted">{f.reason}</p>
                </div>
                <p className="text-sm text-muted">{f.timing}</p>
                <div className="flex gap-2">
                  {f.reminder && !f.reminder.stale
                    ? <Link className="btn-ghost" href={f.reminder.status === "Pending" ? "/reminders" : `/reminders/${encodeURIComponent(f.reminder.id)}`}>Open reminder</Link>
                    : <Link className="btn-ghost" href={`/intelligence?client=${encodeURIComponent(f.clientId)}&purpose=${f.kind === "note" ? "follow_up" : "payment_reminder"}#drafts`}>Draft message</Link>}
                </div>
              </li>
            ))}
          </ul>
        )}
        {follow.length > 25 && <p className="mt-2 text-xs text-muted">Showing 25 of {follow.length}.</p>}
      </section>

      <section aria-labelledby="client-title" id="client" className="mb-10 scroll-mt-20">
        <SectionTitle icon={UserRound} id="client-title" title="Client view" hint="Everything here links back to a record." />
        <form method="get" action="/intelligence#client" className="mb-4 flex flex-wrap items-end gap-2">
          <div className="min-w-56">
            <label className="label" htmlFor="pick-client">Client</label>
            <select id="pick-client" name="client" className="input" defaultValue={selected?.id ?? ""}>
              <option value="">Choose a client</option>
              {sortedClients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <button type="submit" className="btn-ghost">Show</button>
        </form>
        {selected && intel && (
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="card">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link href={`/clients/${encodeURIComponent(selected.id)}`} className="display text-lg hover:underline">{selected.name}</Link>
                <Badge value={intel.summary.state} />
              </div>
              <dl className="mt-3 grid grid-cols-3 gap-3 text-sm">
                <div><dt className="text-muted">Billed</dt><dd className="font-semibold tabular-nums text-strong">{formatINR(intel.summary.total)}</dd></div>
                <div><dt className="text-muted">Received</dt><dd className="font-semibold tabular-nums text-strong">{formatINR(intel.summary.received)}</dd></div>
                <div><dt className="text-muted">Outstanding</dt><dd className="font-semibold tabular-nums text-strong">{formatINR(intel.summary.outstanding)}</dd></div>
              </dl>
              <p className="mt-3 text-sm text-muted">{intel.lastPayment ? `Last payment ${formatINR(intel.lastPayment.amount)} on ${formatDate(dateIST(intel.lastPayment.paidAt))}.` : "No payment recorded yet."} {intel.payments.length} payment(s) in total.</p>
              <h3 className="mb-2 mt-4 text-sm font-semibold text-strong">Risk indicators</h3>
              {intel.risks.length === 0 ? <p className="text-sm text-muted">None with enough evidence.</p> : (
                <ul className="space-y-2 text-sm">{intel.risks.map((r) => <li key={r.label}><span className="font-semibold text-warn">{r.label}.</span> <span className="text-muted">{r.evidence}</span></li>)}</ul>
              )}
              <div className="mt-4"><Source kind="record" /></div>
            </div>
            <div className="card">
              <h3 className="mb-3 font-semibold text-strong">Timeline</h3>
              {intel.timeline.length === 0 ? <p className="text-sm text-muted">No history yet.</p> : (
                <ol className="space-y-2 text-sm">
                  {intel.timeline.map((e, i) => (
                    <li key={`${e.at}${i}`} className="flex justify-between gap-3">
                      <Link href={e.href} className="min-w-0 text-strong hover:underline">{e.text}</Link>
                      <span className="shrink-0 text-xs text-muted">{formatDate(dateIST(e.at) || e.at.slice(0, 10))}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        )}
      </section>

      <section aria-labelledby="drafts-title" id="drafts" className="mb-10 scroll-mt-20">
        <SectionTitle icon={PenLine} id="drafts-title" title="Message drafts" hint="Read and edit before you use it. Nothing is sent automatically." />
        <DraftStudio
          clients={sortedClients.map((c) => ({ id: c.id, name: c.name }))}
          purposes={PURPOSES}
          languages={LANGUAGES}
          aiReady={!!ai.config}
          defaults={{ clientId: selected?.id ?? "", purpose }}
        />
      </section>

      <section aria-labelledby="activity-title" id="activity" className="scroll-mt-20">
        <SectionTitle icon={History} id="activity-title" title={manager ? "AI activity and usage" : "Your AI activity"} hint="No prompts, answers or client details are stored." />
        {usage.length === 0 ? <div className="card"><Empty title="No AI requests yet" /></div> : (
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="card">
              <h3 className="mb-3 font-semibold text-strong">This month</h3>
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div><dt className="text-muted">Requests</dt><dd className="font-semibold text-strong">{t.requests}</dd></div>
                <div><dt className="text-muted">Failed</dt><dd className="font-semibold text-strong">{t.failures}</dd></div>
                <div><dt className="text-muted">Input tokens (reported by provider)</dt><dd className="font-semibold tabular-nums text-strong">{t.inputTokens.toLocaleString("en-IN")}</dd></div>
                <div><dt className="text-muted">Output tokens (reported by provider)</dt><dd className="font-semibold tabular-nums text-strong">{t.outputTokens.toLocaleString("en-IN")}</dd></div>
                <div className="col-span-2"><dt className="text-muted">Estimated cost</dt><dd className="font-semibold text-strong">{t.cost === null ? "Not estimated: prices are not configured" : `US$ ${t.cost.toFixed(4)} (estimate, not a bill)`}</dd></div>
              </dl>
              {manager && (
                <>
                  {([["By feature", groupBy(monthUsage, (r) => r.feature)], ["By user", groupBy(monthUsage, (r) => r.userName)]] as const).map(([label, rows]) => (
                    <div key={label} className="mt-4">
                      <h4 className="mb-1 text-sm font-semibold text-muted">{label}</h4>
                      {rows.map((r) => <p key={r.name} className="flex justify-between text-sm"><span className="capitalize text-strong">{r.name}</span><span className="text-muted">{r.requests} request(s), {r.failures} failed</span></p>)}
                    </div>
                  ))}
                </>
              )}
            </div>
            <div className="card">
              <h3 className="mb-3 font-semibold text-strong">Latest requests</h3>
              <ul className="divide-y divide-line-soft text-sm">
                {usage.slice(0, 10).map((r, i) => (
                  <li key={`${r.at}${i}`} className="flex flex-wrap justify-between gap-2 py-2">
                    <span className="text-strong"><span className="capitalize">{r.feature}</span>{manager ? ` by ${r.userName}` : ""}</span>
                    <span className="text-xs text-muted">{formatDateTime(r.at)}</span>
                    <span className="basis-full text-xs text-muted">{r.model} · {r.status === "ok" ? "answer shown for review" : `failed: ${r.error}`}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </section>
    </>
  );
}
