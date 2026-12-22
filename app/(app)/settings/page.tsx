import { redirect } from "next/navigation";
import { Building2, FileText, Wallet } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { parseLines, timelineToText } from "@/lib/settings-core";
import { ActionForm } from "@/components/ActionForm";
import { ConfirmForm } from "@/components/ConfirmForm";
import { Field, PageHeader, SectionTitle } from "@/components/ui";
import { resetTermsAction, saveSettingsAction } from "./actions";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  if (user.role !== "owner") redirect("/dashboard");
  const s = await getSettings();

  return (
    <>
      <PageHeader title="Settings" subtitle="Business details and the terms printed on every invoice and receipt" />
      <div className="grid gap-6 lg:grid-cols-[11rem_minmax(0,1fr)]">
      <nav aria-label="Settings sections" className="lg:sticky lg:top-24 lg:self-start">
        <ul className="flex flex-wrap gap-1 lg:flex-col lg:border-l lg:border-line-soft">
          {[["#biz", "Business identity"], ["#money", "Payments and GST"], ["#terms-section", "Invoice terms"]].map(([href, label]) => (
            <li key={href}><a href={href} className="flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-muted hover:text-accent-400 lg:min-h-9">{label}</a></li>
          ))}
        </ul>
      </nav>
      <div className="min-w-0 max-w-4xl">
      <ActionForm action={saveSettingsAction} submitLabel="Save settings" keepValues guardUnsaved className="space-y-4">
        <section id="biz" className="card scroll-mt-24 p-6 sm:p-7" aria-labelledby="biz-title">
          <SectionTitle id="biz-title" icon={Building2} title="Business identity" hint="Who your clients see on paperwork and messages. Changes also show on PDFs and receipts you open again." />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Business name *" htmlFor="businessName" hint="On invoices, receipts and reminder messages">
              <input id="businessName" name="businessName" required maxLength={80} defaultValue={s.businessName} className="input" />
            </Field>
            <Field label="Phone" htmlFor="businessPhone" hint="Printed on invoice PDFs. Leave empty to hide it">
              <input id="businessPhone" name="businessPhone" maxLength={30} defaultValue={s.businessPhone} className="input" />
            </Field>
            <Field label="Invoice number prefix" htmlFor="invoicePrefix" hint="Letters, digits or dashes. DAE gives DAE-2026-0001. Stored numbers do not change; very old payments without one follow the new prefix">
              <input id="invoicePrefix" name="invoicePrefix" required maxLength={12} defaultValue={s.invoicePrefix} className="input" />
            </Field>
          </div>
        </section>

        <section id="money" className="card scroll-mt-24 p-6 sm:p-7" aria-labelledby="money-title">
          <SectionTitle id="money-title" icon={Wallet} title="Payments and GST" hint="How you get paid and what tax lines appear." />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Your UPI ID" htmlFor="businessUpiId" hint="Adds a pay-by-UPI QR code to due invoices and the UPI ID to reminder messages">
              <input id="businessUpiId" name="businessUpiId" maxLength={80} autoCapitalize="none" defaultValue={s.businessUpiId} className="input" />
            </Field>
            <Field label="Your GST number" htmlFor="businessGstin" hint="Printed on invoice PDFs when a GST rate is set, which also titles them Tax Invoice">
              <input id="businessGstin" name="businessGstin" maxLength={15} autoCapitalize="characters" defaultValue={s.businessGstin} className="input uppercase" />
            </Field>
            <Field label="GST rate (%)" htmlFor="gstRate" hint="Adds GST lines to invoice PDFs; 0 or empty adds none. Amounts you record are treated as GST-inclusive">
              <input id="gstRate" name="gstRate" type="number" min="0" max="50" step="0.01" defaultValue={s.gstRate || ""} className="input" />
            </Field>
          </div>
        </section>

        <section id="terms-section" className="card scroll-mt-24 p-6 sm:p-7" aria-labelledby="terms-title">
          <SectionTitle id="terms-title" icon={FileText} title="Terms on invoices and receipts" hint="Printed on page 2 of every PDF and on the receipt page. Write in plain English." />
          <div className="space-y-4">
            <Field label="Refund policy *" htmlFor="refundPolicy" hint="Up to 300 characters. Listed first in the terms">
              <input key={s.refundPolicy} id="refundPolicy" name="refundPolicy" required maxLength={300} defaultValue={s.refundPolicy} className="input" />
            </Field>
            <Field label="Monthly work timeline" htmlFor="timeline" hint='One line per step: "Day 1 to 2 | What happens". Leave empty for the default wording'>
              <textarea key={timelineToText(s.timeline)} id="timeline" name="timeline" rows={6} defaultValue={timelineToText(s.timeline)} className="input font-mono text-xs" />
            </Field>
            <Field label="What happens after the client pays" htmlFor="afterPayment" hint="One point per line. Leave empty for the default wording">
              <textarea key={s.afterPayment.join("\n")} id="afterPayment" name="afterPayment" rows={5} defaultValue={s.afterPayment.join("\n")} className="input" />
            </Field>
            <Field label="Other terms" htmlFor="terms" hint="One point per line, after the refund policy. Leave empty for the default wording">
              <textarea key={s.terms.join("\n")} id="terms" name="terms" rows={8} defaultValue={s.terms.join("\n")} className="input" />
            </Field>
          </div>
          <p className="mt-3 text-xs text-muted">Currently {s.timeline.length} timeline steps, {parseLines(s.afterPayment.join("\n")).length} after-payment points and {s.terms.length + 1} terms.</p>
        </section>
      </ActionForm>

      <div className="mt-4">
        <ConfirmForm
          action={resetTermsAction}
          confirmMessage="Replace the refund policy, timeline and terms with the built-in default wording? Your business details stay."
          label="Reset terms to default wording"
          confirmLabel="Reset terms"
          className="btn-ghost max-sm:min-h-11"
        />
      </div>
      </div>
      </div>
    </>
  );
}
