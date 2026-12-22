import { randomUUID } from "node:crypto";
import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { FirstPaymentToggle } from "@/components/FirstPaymentToggle";
import { Field, SectionTitle } from "@/components/ui";
import { CalendarDays, IndianRupee, StickyNote, UserRound } from "lucide-react";
import type { FormState } from "@/lib/errors";
import type { Client, User } from "@/lib/types";
import { DEFAULT_SERVICE, isoToIstInput, serviceName } from "@/lib/utils";
import { PAYMENT_METHODS } from "@/lib/validation";

/** Shared add/edit form. `staffList` is only passed for managers (assignment control). */
export function ClientForm({
  action,
  client,
  staffList,
  canEditAmount,
  submitLabel,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  client?: Client;
  staffList?: User[];
  canEditAmount: boolean;
  submitLabel: string;
}) {
  return (
    <ActionForm action={action} submitLabel={submitLabel} guardUnsaved
      secondary={<Link href={client ? `/clients/${client.id}` : "/clients"} className="btn-ghost max-sm:min-h-11">Cancel</Link>}
      className="max-w-4xl space-y-4 max-sm:[&_button]:min-h-11">
      <section className="card p-5 sm:p-7 lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-8" aria-labelledby="sec-contact">
      <SectionTitle id="sec-contact" icon={UserRound} title="Client details" hint="Who they are and how to reach them." />
      <div className="grid min-w-0 content-start gap-4 sm:grid-cols-2">
        <Field label="Client name *" htmlFor="name">
          <input id="name" name="name" required maxLength={120} defaultValue={client?.name} className="input" />
        </Field>
        <Field label="Business name" htmlFor="business">
          <input id="business" name="business" maxLength={150} defaultValue={client?.business} className="input" />
        </Field>
        <Field label="Mobile number *" htmlFor="mobile" hint="10-digit Indian number">
          <input id="mobile" name="mobile" type="tel" inputMode="tel" required defaultValue={client?.mobile} className="input" />
        </Field>
        <Field label="WhatsApp number" htmlFor="whatsapp" hint="Leave empty to use the mobile number">
          <input id="whatsapp" name="whatsapp" type="tel" inputMode="tel" defaultValue={client?.whatsapp} className="input" />
        </Field>
        <Field label="Email" htmlFor="email">
          <input id="email" name="email" type="email" maxLength={200} defaultValue={client?.email} className="input" />
        </Field>
        <Field label="Course / plan" htmlFor="service" hint="Shown on invoices. Billing type below decides Monthly Plan or one-time">
          <input id="service" name="service" maxLength={150} defaultValue={client ? serviceName(client.service) : DEFAULT_SERVICE} placeholder={DEFAULT_SERVICE} className="input" />
        </Field>
      </div>
      </section>

      <section className="card p-5 sm:p-7 lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-8" aria-labelledby="sec-billing">
      <SectionTitle id="sec-billing" icon={IndianRupee} title="Billing" hint="How much and how often this client pays." />
      <div className="grid min-w-0 content-start gap-4 sm:grid-cols-2">
        <Field label="Billing type *" htmlFor="billingType" hint="Monthly: same amount is due on the same date every month">
          <select id="billingType" name="billingType" defaultValue={client?.billingType ?? "monthly"} disabled={!canEditAmount} className="input">
            <option value="monthly">Monthly</option>
            <option value="one-time">One-time</option>
          </select>
          {!canEditAmount && <input type="hidden" name="billingType" value={client?.billingType ?? "monthly"} />}
        </Field>
        <Field label="Monthly amount (INR)" htmlFor="monthlyAmount"
          hint={client ? "Changing this resets the price for ALL months. To change only future months use \"Change monthly amount\" on the client profile" : "Fill this for Monthly clients"}>
          <input id="monthlyAmount" name="monthlyAmount" type="number" min="0" step="0.01"
            defaultValue={client?.monthlyAmount || ""} readOnly={!canEditAmount} className="input" />
        </Field>
        <Field label="Total amount (INR)" htmlFor="totalAmount" hint="Fill this for One-time clients only">
          <input id="totalAmount" name="totalAmount" type="number" min="0" step="0.01"
            defaultValue={client?.totalAmount || ""} readOnly={!canEditAmount} className="input" />
          {!canEditAmount && <p className="mt-1 text-xs text-muted">Only an admin or the owner can change billing.</p>}
        </Field>
        {!client && (
          <Field label="Stage" htmlFor="stage" hint="A lead is not billed until you activate it">
            <select id="stage" name="stage" defaultValue="active" className="input">
              <option value="active">Active client</option>
              <option value="lead">Lead (not billed yet)</option>
            </select>
          </Field>
        )}
        <Field label="GST number (optional)" htmlFor="gstin" hint="Printed on the invoice. 15 characters">
          <input id="gstin" name="gstin" maxLength={15} autoCapitalize="characters" defaultValue={client?.gstin} className="input uppercase" />
        </Field>
      </div>
      </section>

      <section className="card p-5 sm:p-7 lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-8" aria-labelledby="sec-schedule">
      <SectionTitle id="sec-schedule" icon={CalendarDays} title="Schedule and ownership" hint="Setup date, first due date and who looks after this client." />
      <div className="grid min-w-0 content-start gap-4 sm:grid-cols-2">
        <Field label="Setup date & time *" htmlFor="setupAt" hint="India time (IST)">
          <input id="setupAt" name="setupAt" type="datetime-local" required
            defaultValue={client ? isoToIstInput(client.setupAt) : ""} className="input" />
        </Field>
        <Field label="First due date *" htmlFor="dueDate" hint="Monthly clients: this day repeats every month (e.g. 5th)">
          <input id="dueDate" name="dueDate" type="date" required defaultValue={client?.dueDate} className="input" />
        </Field>
        {staffList && (
          <Field label="Assigned to" htmlFor="assignedTo">
            <select id="assignedTo" name="assignedTo" defaultValue={client?.assignedTo ?? ""} className="input">
              <option value="">Me</option>
              {staffList.map((u) => (
                <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
              ))}
            </select>
          </Field>
        )}
      </div>
      </section>

      <section className="card p-5 sm:p-7 lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-8" aria-labelledby="sec-notes">
      <SectionTitle id="sec-notes" icon={StickyNote} title="Notes" />
      <Field label="Notes" htmlFor="notes">
        <textarea id="notes" name="notes" rows={3} maxLength={1000} defaultValue={client?.notes} className="input" />
      </Field>
      </section>

      {!client && (
        <FirstPaymentToggle>
          {/* One-time token: a double click cannot record the payment twice. */}
          <input type="hidden" name="pay_token" value={randomUUID()} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Amount received (INR) *" htmlFor="pay_amount" hint="For a monthly client this counts toward the first month">
              <input id="pay_amount" name="pay_amount" type="number" min="0.01" step="0.01" className="input" />
            </Field>
            <Field label="Payment method *" htmlFor="pay_method">
              <select id="pay_method" name="pay_method" defaultValue="UPI" className="input">
                {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </Field>
            <Field label="Payment date & time *" htmlFor="pay_paidAt" hint="India time (IST)">
              <input id="pay_paidAt" name="pay_paidAt" type="datetime-local" defaultValue={isoToIstInput(new Date().toISOString())} className="input" />
            </Field>
            <Field label="Transaction reference" htmlFor="pay_reference">
              <input id="pay_reference" name="pay_reference" maxLength={120} className="input" />
            </Field>
            <Field label="UPI payer name" htmlFor="pay_upiName" hint="Required for UPI payments">
              <input id="pay_upiName" name="pay_upiName" maxLength={120} className="input" />
            </Field>
            <Field label="UPI ID" htmlFor="pay_upiId" hint="Example: name@bank">
              <input id="pay_upiId" name="pay_upiId" maxLength={80} autoCapitalize="none" className="input" />
            </Field>
          </div>
          <div className="mt-4">
            <Field label="Payment notes" htmlFor="pay_notes">
              <textarea id="pay_notes" name="pay_notes" rows={2} maxLength={500} className="input" />
            </Field>
          </div>
        </FirstPaymentToggle>
      )}
    </ActionForm>
  );
}
