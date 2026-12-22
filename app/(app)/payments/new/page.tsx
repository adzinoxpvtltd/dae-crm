import { randomUUID } from "node:crypto";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { listClients, listPayments } from "@/lib/db";
import { summarizeClient } from "@/lib/finance";
import { canViewClient } from "@/lib/permissions";
import { ClientAmountFields, MethodFields, PaymentSummary } from "@/components/PaymentFields";
import { formatDate, formatINR, isoToIstInput } from "@/lib/utils";
import { ActionForm } from "@/components/ActionForm";
import { Empty, Field, PageHeader } from "@/components/ui";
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

  const choices = options.map(({ c, s }) => ({
    id: c.id,
    name: c.name,
    label: `${c.name} · ${s.outstanding > 0 ? `pending ${formatINR(s.outstanding)}` : `next ${formatINR(s.nextAmount)}`} · due ${formatDate(s.nextDue)}`,
    due: Math.min(s.outstanding > 0 ? s.outstanding : s.nextAmount, s.maxPayable),
    max: s.maxPayable,
    pending: s.outstanding > 0,
    received: s.received,
    outstanding: s.outstanding,
    nextDue: s.nextDue ? formatDate(s.nextDue) : "",
  }));

  return (
    <>
      <PageHeader title="Add payment" subtitle="Record money received from a client" />
      <div className="max-w-4xl">
        {asked && (
          <p role="status" className="mb-6 rounded-xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm text-strong">
            {asked.name} has nothing to pay right now, so no client is selected below.
          </p>
        )}
        {options.length === 0 ? (
          <div className="card"><Empty title="No clients with pending payments" hint="Add a client, or all payments are already complete." /></div>
        ) : (
          <ActionForm
            action={createPaymentAction}
            submitLabel="Save payment"
            guardUnsaved
            secondary={<Link href="/payments" className="btn-ghost max-sm:min-h-11">Cancel</Link>}
            className="space-y-4 [&_button]:max-sm:min-h-11"
          >
            {/* One-time token: a double click or refresh cannot create a second payment. */}
            <input type="hidden" name="token" value={randomUUID()} />
            <section className="card grid gap-5 p-5 sm:p-7 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-8" aria-labelledby="pay-who">
            <div>
              <p className="eyebrow">Step 1 of 2</p>
              <h2 id="pay-who" className="display mt-2 text-lg leading-6">Amount and client</h2>
              <p className="mt-1 text-sm text-muted">Who paid and how much was received.</p>
            </div>
            <div className="grid min-w-0 content-start gap-4 sm:grid-cols-2">
              <ClientAmountFields selected={selected ?? ""} options={choices} />
            </div>
            </section>

            <section className="card grid gap-5 p-5 sm:p-7 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-8" aria-labelledby="pay-how">
            <div>
              <p className="eyebrow">Step 2 of 2</p>
              <h2 id="pay-how" className="display mt-2 text-lg leading-6">Payment details</h2>
              <p className="mt-1 text-sm text-muted">Method, time and the proof of payment.</p>
            </div>
            <div className="min-w-0">
            <div className="grid gap-4 sm:grid-cols-2">
              <MethodFields />
              <Field label="Payment date & time *" htmlFor="paidAt" hint="India time (IST)">
                <input id="paidAt" name="paidAt" type="datetime-local" required
                  defaultValue={isoToIstInput(new Date().toISOString())} className="input" />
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
            </div>
            </section>

            <PaymentSummary options={choices} />
          </ActionForm>
        )}
      </div>
    </>
  );
}
