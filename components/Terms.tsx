import { allTerms, type Settings } from "@/lib/settings-core";

/** Service terms, monthly work timeline and what happens after payment (edited in Settings). */
export function ServiceTerms({ settings }: { settings: Settings }) {
  return (
    <section className="mt-6 space-y-6 text-sm" aria-label="Service terms and monthly work timeline">
      <div>
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-accent-400">
          Monthly work timeline <span className="font-normal normal-case text-muted">(a month starts on the payment date)</span>
        </h2>
        <ul className="divide-y divide-line-soft overflow-hidden rounded-xl border border-line-soft">
          {settings.timeline.map((row) => (
            <li key={row.when + row.work} className="grid gap-1 px-3.5 py-2.5 sm:grid-cols-[110px_1fr] sm:gap-4">
              <span className="font-semibold text-strong">{row.when}</span>
              <span className="text-body">{row.work}</span>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-accent-400">What happens after you pay</h2>
        <ol className="list-decimal space-y-1.5 pl-5 text-body marker:font-semibold marker:text-accent-400">
          {settings.afterPayment.map((item) => <li key={item}>{item}</li>)}
        </ol>
      </div>

      <div>
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-accent-400">Terms</h2>
        <ul className="list-disc space-y-1.5 pl-5 text-body marker:text-accent-400">
          {allTerms(settings).map((item) => (
            <li key={item} className={item.startsWith("Refund policy") ? "font-semibold text-strong" : undefined}>{item}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
