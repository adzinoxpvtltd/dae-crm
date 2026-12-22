import { redirect } from "next/navigation";
import { Building2, FileText, RotateCcw } from "lucide-react";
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
      <ActionForm action={saveSettingsAction} submitLabel="Save settings" keepValues className="max-w-4xl space-y-6">
        <section className="card p-6 sm:p-7" aria-labelledby="biz">
          <SectionTitle id="biz" icon={Building2} title="Business details" hint="Shown on invoices, receipts and WhatsApp messages." />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Business name *" htmlFor="businessName">
              <input id="businessName" name="businessName" required maxLength={80} defaultValue={s.businessName} className="input" />
            </Field>
            <Field label="Phone (shown on invoices)" htmlFor="businessPhone">
              <input id="businessPhone" name="businessPhone" maxLength={30} defaultValue={s.businessPhone} className="input" />
            </Field>
            <Field label="Your UPI ID" htmlFor="businessUpiId" hint="Due invoices get a pay-by-UPI QR code">
              <input id="businessUpiId" name="businessUpiId" maxLength={80} autoCapitalize="none" defaultValue={s.businessUpiId} className="input" />
            </Field>
            <Field label="Invoice number prefix" htmlFor="invoicePrefix" hint="Example: DAE gives DAE-2026-0001">
              <input id="invoicePrefix" name="invoicePrefix" required maxLength={12} defaultValue={s.invoicePrefix} className="input" />
            </Field>
            <Field label="Your GST number" htmlFor="businessGstin" hint="Leave empty if you do not charge GST">
              <input id="businessGstin" name="businessGstin" maxLength={15} autoCapitalize="characters" defaultValue={s.businessGstin} className="input uppercase" />
            </Field>
            <Field label="GST rate (%)" htmlFor="gstRate" hint="0 or empty = no GST lines. Amounts you record are treated as GST-inclusive">
              <input id="gstRate" name="gstRate" type="number" min="0" max="50" step="0.01" defaultValue={s.gstRate || ""} className="input" />
            </Field>
          </div>
        </section>

        <section className="card p-6 sm:p-7" aria-labelledby="terms-title">
          <SectionTitle id="terms-title" icon={FileText} title="Terms on invoices and receipts" hint="Printed on page 2 of every PDF and on the receipt page. Write in plain English." />
          <div className="space-y-4">
            <Field label="Refund policy" htmlFor="refundPolicy">
              <input id="refundPolicy" name="refundPolicy" required maxLength={300} defaultValue={s.refundPolicy} className="input" />
            </Field>
            <Field label="Monthly work timeline" htmlFor="timeline" hint='One line per step: "Day 1 to 2 | What happens"'>
              <textarea id="timeline" name="timeline" rows={6} defaultValue={timelineToText(s.timeline)} className="input font-mono text-xs" />
            </Field>
            <Field label="What happens after the client pays" htmlFor="afterPayment" hint="One point per line">
              <textarea id="afterPayment" name="afterPayment" rows={5} defaultValue={s.afterPayment.join("\n")} className="input" />
            </Field>
            <Field label="Other terms" htmlFor="terms" hint="One point per line. The refund policy is always added at the top">
              <textarea id="terms" name="terms" rows={8} defaultValue={s.terms.join("\n")} className="input" />
            </Field>
          </div>
          <p className="mt-3 text-xs text-muted">Currently {s.timeline.length} timeline steps, {parseLines(s.afterPayment.join("\n")).length} after-payment points and {s.terms.length + 1} terms.</p>
        </section>
      </ActionForm>

      <div className="mt-4 max-w-4xl">
        <ConfirmForm
          action={resetTermsAction}
          confirmMessage="Replace the refund policy, timeline and terms with the built-in default wording? Your business details stay."
          label="Reset terms to default wording"
          confirmLabel="Reset terms"
          className="btn-ghost"
        />
      </div>
    </>
  );
}
