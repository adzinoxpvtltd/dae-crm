import { randomUUID } from "node:crypto";
import { requireUser } from "@/lib/auth";
import { listClients, listPayments } from "@/lib/db";
import { summarizeClient } from "@/lib/finance";
import { canViewClient } from "@/lib/permissions";
import { PAYMENT_METHODS } from "@/lib/validation";
import { formatDate, formatINR, isoToIstInput } from "@/lib/utils";
import { ActionForm } from "@/components/ActionForm";
import { Banknote, CreditCard } from "lucide-react";
import { Empty, Field, PageHeader, SectionTitle } from "@/components/ui";
import { createPaymentAction } from "../actions";

export const metadata = { title: "Add payment" };

export default async function NewPaymentPage({ searchParams }: { searchParams: Promise<{ clientId?: string }> }) {
  const { clientId } = await searchParams;
  const user = await requireUser();
  const [clients, payments] = await Promise.all([listClients(), listPayments()]);
  const options = clients
    .filter((c) => c.status !== "archived" && c.status !== "lead" && canViewClient(user, c))
    .map((c) => ({ c, s: summarizeClient(c, payments.filter((p) => p.clientId === c.id)) }))
    .filter(({ s }) => s.maxPayable > 0);
  // Only preselect a client who is really in the list. Otherwise the browser would silently pick the first one.
  const selected = options.some(({ c }) => c.id === clientId) ? clientId : "";
  const asked = clientId && !selected ? clients.find((c) => c.id === clientId && canViewClient(user, c)) : undefined;

  return (
    <>
      <PageHeader title="Add payment" subtitle="Record money received from a client" />
      <div className="max-w-4xl">
        {asked && (
          <p role="status" className="mb-6 rounded-2xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm text-strong">
            {asked.name} has nothing to pay right now, so no client is selected below.
          </p>
        )}
        {options.length === 0 ? (
          <div className="card"><Empty title="No clients with pending payments" hint="Add a client, or all payments are already complete." /></div>
        ) : (
          <ActionForm action={createPaymentAction} submitLabel="Save payment" className="space-y-6">
            {/* One-time token: a double click or refresh cannot create a second payment. */}
            <input type="hidden" name="token" value={randomUUID()} />
            <section className="card p-6 sm:p-7" aria-labelledby="pay-who">
            <SectionTitle id="pay-who" icon={Banknote} title="Amount and client" hint="Who paid and how much was received." />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Client *" htmlFor="clientId">
                <select id="clientId" name="clientId" required defaultValue={selected} className="input">
                  <option value="" disabled>Select client</option>
                  {options.map(({ c, s }) => (
                    <option key={c.id} value={c.id}>
                      {c.name} · {s.outstanding > 0 ? `pending ${formatINR(s.outstanding)}` : `next ${formatINR(s.nextAmount)}`} · due {formatDate(s.nextDue)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Amount received (INR) *" htmlFor="amount">
                <input id="amount" name="amount" type="number" min="0.01" step="0.01" required className="input" />
              </Field>
            </div>
            </section>

            <section className="card p-6 sm:p-7" aria-labelledby="pay-how">
            <SectionTitle id="pay-how" icon={CreditCard} title="Payment details" hint="Method, time and the proof of payment." />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Payment method *" htmlFor="method">
                <select id="method" name="method" required defaultValue="UPI" className="input">
                  {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </Field>
              <Field label="Payment date & time *" htmlFor="paidAt" hint="India time (IST)">
                <input id="paidAt" name="paidAt" type="datetime-local" required
                  defaultValue={isoToIstInput(new Date().toISOString())} className="input" />
              </Field>
              <Field label="UPI payer name" htmlFor="upiName" hint="Required for UPI payments">
                <input id="upiName" name="upiName" maxLength={120} className="input" />
              </Field>
              <Field label="UPI ID" htmlFor="upiId" hint="Example: name@bank">
                <input id="upiId" name="upiId" maxLength={80} autoCapitalize="none" className="input" />
              </Field>
              <Field label="Transaction reference" htmlFor="reference">
                <input id="reference" name="reference" maxLength={120} className="input" />
              </Field>
            </div>
            <div className="mt-4">
              <Field label="Notes" htmlFor="notes">
                <textarea id="notes" name="notes" rows={2} maxLength={500} className="input" />
              </Field>
            </div>
            </section>
          </ActionForm>
        )}
      </div>
    </>
  );
}
