import { randomUUID } from "node:crypto";
import { notFound } from "next/navigation";
import { requireManager } from "@/lib/auth";
import { getClient, getPayment, listClients } from "@/lib/db";
import { MethodFields } from "@/components/PaymentFields";
import { formatDateTime, isoToIstInput } from "@/lib/utils";
import { ActionForm } from "@/components/ActionForm";
import { Banknote, CreditCard } from "lucide-react";
import { Field, PageHeader, SectionTitle } from "@/components/ui";
import { updatePaymentAction } from "../../actions";

export const metadata = { title: "Edit payment" };

export default async function EditPaymentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireManager();
  const [p, clients] = await Promise.all([getPayment(id), listClients()]);
  if (!p || p.status === "void") notFound();
  const client = clients.find((c) => c.id === p.clientId);

  return (
    <>
      <PageHeader title="Edit payment" subtitle={`${p.id} · ${client?.name ?? p.clientName}`} />
      <div className="max-w-4xl">
        <p className="mb-6 rounded-2xl border border-accent-500/30 bg-accent-500/10 px-3.5 py-2.5 text-sm text-body">
          Every change is saved in the activity log with the old and new value.
          {p.editedAt && <> Last edited {formatDateTime(p.editedAt)}.</>}
        </p>
        <ActionForm action={updatePaymentAction.bind(null, id)} submitLabel="Save changes" className="space-y-6">
          <input type="hidden" name="clientId" value={p.clientId} />
          <input type="hidden" name="token" value={randomUUID()} />
          <section className="card p-6 sm:p-7" aria-labelledby="pe-1">
          <SectionTitle id="pe-1" icon={Banknote} title="Amount and method" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Amount received (INR) *" htmlFor="amount">
              <input id="amount" name="amount" type="number" min="0.01" step="0.01" required defaultValue={p.amount} className="input" />
            </Field>
            <MethodFields method={p.method} upiName={p.upiName} upiId={p.upiId} />
          </div>
          </section>
          <section className="card p-6 sm:p-7" aria-labelledby="pe-2">
          <SectionTitle id="pe-2" icon={CreditCard} title="Proof of payment" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Payment date & time *" htmlFor="paidAt" hint="India time (IST)">
              <input id="paidAt" name="paidAt" type="datetime-local" required defaultValue={isoToIstInput(p.paidAt)} className="input" />
            </Field>
            <Field label="Transaction reference" htmlFor="reference">
              <input id="reference" name="reference" maxLength={120} defaultValue={p.reference} className="input" />
            </Field>
          </div>
          <div className="mt-4">
            <Field label="Notes" htmlFor="notes">
              <textarea id="notes" name="notes" rows={2} maxLength={500} defaultValue={p.notes} className="input" />
            </Field>
          </div>
          </section>
        </ActionForm>
      </div>
    </>
  );
}
