import { randomUUID } from "node:crypto";
import { notFound } from "next/navigation";
import { requireManager } from "@/lib/auth";
import { getClient, getPayment, listClients } from "@/lib/db";
import { MethodFields } from "@/components/PaymentFields";
import { formatDateTime, isoToIstInput } from "@/lib/utils";
import { ActionForm } from "@/components/ActionForm";
import { Field, PageHeader } from "@/components/ui";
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
        <p className="mb-6 rounded-xl border border-line bg-ink-900 px-3.5 py-2.5 text-sm text-body">
          Every change is saved in the activity log with the old and new value.
          {p.editedAt && <> Last edited {formatDateTime(p.editedAt)}.</>}
        </p>
        <ActionForm action={updatePaymentAction.bind(null, id)} submitLabel="Save changes" className="space-y-4 [&_button]:max-sm:min-h-11">
          <input type="hidden" name="clientId" value={p.clientId} />
          <input type="hidden" name="token" value={randomUUID()} />
          <section className="card grid gap-5 p-5 sm:p-7 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-8" aria-labelledby="pe-1">
          <div>
            <p className="eyebrow">Step 1 of 2</p>
            <h2 id="pe-1" className="display mt-2 text-lg leading-6">Amount and method</h2>
          </div>
          <div className="grid min-w-0 content-start gap-4 sm:grid-cols-2">
            <Field label="Amount received (INR) *" htmlFor="amount">
              <input id="amount" name="amount" type="number" min="0.01" step="0.01" required defaultValue={p.amount} className="input" />
            </Field>
            <MethodFields method={p.method} upiName={p.upiName} upiId={p.upiId} />
          </div>
          </section>
          <section className="card grid gap-5 p-5 sm:p-7 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-8" aria-labelledby="pe-2">
          <div>
            <p className="eyebrow">Step 2 of 2</p>
            <h2 id="pe-2" className="display mt-2 text-lg leading-6">Proof of payment</h2>
          </div>
          <div className="min-w-0">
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
          </div>
          </section>
        </ActionForm>
      </div>
    </>
  );
}
