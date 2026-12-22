"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { audit, createPayment, getClient, type PaymentGuard, getPayment, listPayments, unvoidPayment, updatePayment, voidPayment, withPaymentLock } from "@/lib/db";
import { UserError, safeMessage, type FormState, invalid } from "@/lib/errors";
import { summarizeClient } from "@/lib/finance";
import { canViewClient, isManager } from "@/lib/permissions";
import { formatINR } from "@/lib/utils";
import { firstError, paymentSchema } from "@/lib/validation";

export async function createPaymentAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = paymentSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return invalid(parsed.error);
  const d = parsed.data;
  let paymentId: string;
  try {
    const client = await getClient(d.clientId);
    if (!client || client.status === "archived" || client.status === "lead" || !canViewClient(user, client)) {
      throw new UserError("Client not found");
    }
    // Checked inside createPayment against fresh data, right before and right after the write.
    const withinBalance: PaymentGuard = (existing) => {
      const { maxPayable, monthly } = summarizeClient(client, existing);
      if (d.amount <= maxPayable) return null;
      return monthly
        ? `Amount is too high. At most ${formatINR(maxPayable)} can be recorded (dues plus one month in advance)`
        : `Amount exceeds the outstanding balance of ${formatINR(maxPayable)}`;
    };
    const { payment, duplicate } = await createPayment({
      clientId: client.id,
      clientName: client.name,
      amount: d.amount,
      method: d.method,
      upiId: d.method === "UPI" ? d.upiId : "",
      upiName: d.method === "UPI" ? d.upiName : "",
      paidAt: d.paidAt,
      reference: d.reference,
      notes: d.notes,
      idempotencyKey: d.token,
      recordedBy: user.id,
    }, withinBalance);
    if (!duplicate) await audit(user, "payment.create", "payment", payment.id, `${client.id} ${formatINR(d.amount)}`);
    paymentId = payment.id;
  } catch (e) {
    return { error: safeMessage(e) };
  }
  redirect(`/payments/${paymentId}/receipt?saved=1`);
}

export async function voidPaymentAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  if (!isManager(user)) redirect("/payments");
  const id = String(fd.get("id") ?? "");
  const reason = String(fd.get("reason") ?? "").trim().slice(0, 300);
  if (!reason) redirect("/payments?error=" + encodeURIComponent("Give a reason to void a payment"));
  const p = await getPayment(id);
  if (!p || p.status === "void") redirect("/payments");
  await voidPayment(id, reason, user.id);
  await audit(user, "payment.void", "payment", id, `${p.clientId} ${formatINR(p.amount)}: ${reason}`);
  redirect(`/payments?notice=${encodeURIComponent("Payment voided")}`);
}

/** Owner/admin only. The old and new values are written to the activity log. */
export async function updatePaymentAction(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  if (!isManager(user)) return { error: "Only an admin or the owner can edit a payment" };
  const parsed = paymentSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return invalid(parsed.error);
  const d = parsed.data;
  try {
    await withPaymentLock(async () => {
      const p = await getPayment(id);
      if (!p) throw new UserError("Payment not found");
      if (p.status === "void") throw new UserError("A voided payment cannot be edited");
      const client = await getClient(p.clientId);
      if (!client) throw new UserError("Client not found");
      const others = (await listPayments()).filter((x) => x.clientId === client.id && x.id !== id);
      const { maxPayable } = summarizeClient(client, others);
      // Only a bigger amount needs the check: fixing a reference on an old payment must always be possible.
      if (d.amount > p.amount && d.amount > maxPayable) {
        throw new UserError(`Amount is too high. At most ${formatINR(maxPayable)} can be recorded for this payment`);
      }
      const next = {
        amount: d.amount,
        method: d.method,
        upiId: d.method === "UPI" ? d.upiId : "",
        upiName: d.method === "UPI" ? d.upiName : "",
        paidAt: d.paidAt,
        reference: d.reference,
        notes: d.notes,
      };
      const changes = (Object.keys(next) as (keyof typeof next)[])
        .filter((k) => String(next[k]) !== String(p[k]))
        .map((k) => `${k}: ${String(p[k]) || "-"} -> ${String(next[k]) || "-"}`);
      if (changes.length === 0) throw new UserError("Nothing was changed");
      await updatePayment(id, next, user.id);
      await audit(user, "payment.edit", "payment", id, changes.join("; "));
    });
  } catch (e) {
    return { error: safeMessage(e) };
  }
  redirect(`/payments/${id}/receipt?notice=${encodeURIComponent("Payment updated")}`);
}

/** Owner/admin only: a voided payment counts again, if the client can still take that amount. */
export async function unvoidPaymentAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  if (!isManager(user)) redirect("/payments");
  const id = String(fd.get("id") ?? "");
  const back = (message: string): never => redirect(`/payments?error=${encodeURIComponent(message)}`);
  await withPaymentLock(async () => {
    const p = await getPayment(id);
    if (!p) back("Payment not found");
    if (p!.status !== "void") back("This payment is not voided");
    const client = await getClient(p!.clientId);
    if (!client) back("The client of this payment no longer exists");
    const others = (await listPayments()).filter((x) => x.clientId === p!.clientId && x.id !== id);
    const { maxPayable } = summarizeClient(client!, others);
    if (p!.amount > maxPayable) {
      back(`Cannot restore: ${formatINR(p!.amount)} is more than this client can pay now (at most ${formatINR(maxPayable)}).`);
    }
    await unvoidPayment(id);
    await audit(user, "payment.unvoid", "payment", id, `${p!.clientId} ${formatINR(p!.amount)} (was void: ${p!.voidReason})`);
  });
  redirect(`/payments?notice=${encodeURIComponent("Payment restored")}`);
}
