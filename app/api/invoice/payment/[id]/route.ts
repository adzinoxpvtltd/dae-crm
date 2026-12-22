import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { audit, listClients, listPayments, listUsers } from "@/lib/db";
import { summarizeClient } from "@/lib/finance";
import { paymentInvoicePdf } from "@/lib/invoice";
import { invoiceNumber } from "@/lib/invoice-number";
import { canViewClient } from "@/lib/permissions";
import { dateIST, displayStaffName } from "@/lib/utils";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  // Everything is requested at once so it costs a single round trip.
  const [payments, clients, users, settings] = await Promise.all([listPayments(), listClients(), listUsers(), getSettings()]);
  const payment = payments.find((p) => p.id === id);
  const client = payment && clients.find((c) => c.id === payment.clientId);
  if (!payment || !client || !canViewClient(user, client)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // A receipt shows the balance as it stood when this payment was made, not today's balance.
  const summary = summarizeClient(
    client,
    payments.filter((p) => p.clientId === client.id && p.paidAt <= payment.paidAt),
    dateIST(payment.paidAt),
  );
  const bytes = await paymentInvoicePdf({
    payment,
    client,
    summary,
    recordedBy: displayStaffName(users.find((u) => u.id === payment.recordedBy), settings.businessName),
    number: invoiceNumber(payment, payments, settings.invoicePrefix),
    settings,
  });
  await audit(user, "invoice.download", "payment", id);

  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="invoice-${payment.id}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
