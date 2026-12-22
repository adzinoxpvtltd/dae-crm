import { allTerms, type Settings } from "@/lib/settings-core";

/** Service terms, monthly work timeline and what happens after payment (edited in Settings). */
export function ServiceTerms({ settings }: { settings: Settings }) {
  return (
    <section className="mt-6 space-y-6 text-sm" aria-label="Terms and monthly plan schedule">
      <div>
        <h2 className="eyebrow mb-2 print:break-after-avoid print:text-black">
          Monthly plan schedule <span className="font-normal normal-case tracking-normal text-muted">(a month starts on the payment date)</span>
        </h2>
        <ul className="divide-y divide-line-soft border-y border-line-soft print:divide-black/15 print:border-black/20">
          {settings.timeline.map((row) => (
            <li key={row.when + row.work} className="grid gap-1 py-2.5 print:break-inside-avoid sm:grid-cols-[110px_1fr] sm:gap-4">
              <span className="font-semibold text-strong">{row.when}</span>
              <span className="text-body">{row.work}</span>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h2 className="eyebrow mb-2 print:break-after-avoid print:text-black">What happens after you pay</h2>
        <ol className="list-decimal space-y-1.5 pl-5 text-body marker:font-semibold marker:text-muted">
          {settings.afterPayment.map((item) => <li key={item}>{item}</li>)}
        </ol>
      </div>

      <div>
        <h2 className="eyebrow mb-2 print:break-after-avoid print:text-black">Terms</h2>
        <ul className="list-disc space-y-1.5 pl-5 text-body marker:text-muted">
          {allTerms(settings).map((item) => (
            <li key={item} className={item.startsWith("Refund policy") ? "font-semibold text-strong" : undefined}>{item}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
