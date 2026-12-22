import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { audit, listClients, listPayments } from "@/lib/db";
import { summarizeClient } from "@/lib/finance";
import { isManager } from "@/lib/permissions";
import { dateIST, monthRange, toCsv } from "@/lib/utils";

export const dynamic = "force-dynamic";

const CSV_HEADERS = { "Content-Type": "text/csv; charset=utf-8", "Cache-Control": "no-store" };

export async function GET(req: Request, { params }: { params: Promise<{ type: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isManager(user)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { type } = await params;
  const date = new Date().toISOString().slice(0, 10);

  if (type === "clients") {
    const [clients, payments] = await Promise.all([listClients(), listPayments()]);
    const rows = clients.map((c) => {
      const s = summarizeClient(c, payments.filter((p) => p.clientId === c.id));
      return [c.id, c.name, c.mobile, c.whatsapp, c.email, c.business, c.service, c.billingType, c.monthlyAmount,
        s.total, s.received, s.outstanding, s.state, c.setupAt, s.nextDue, c.status, c.createdAt];
    });
    await audit(user, "export.clients", "export", "clients");
    return new NextResponse(
      toCsv(["Client ID", "Name", "Mobile", "WhatsApp", "Email", "Business", "Service", "Billing type",
        "Monthly amount", "Billed / total", "Received", "Outstanding", "Payment status", "Setup at",
        "Next due date", "Record status", "Created at"], rows),
      { headers: { ...CSV_HEADERS, "Content-Disposition": `attachment; filename="clients-${date}.csv"` } },
    );
  }

  if (type === "payments") {
    const url = new URL(req.url);
    const month = url.searchParams.get("month") ?? "";
    const dateRe = /^\d{4}-\d{2}-\d{2}$/;
    let from = url.searchParams.get("from") ?? "";
    let to = url.searchParams.get("to") ?? "";
    if (/^\d{4}-\d{2}$/.test(month)) ({ from, to } = monthRange(month));
    const wanted = dateRe.test(from) && dateRe.test(to) ? `${from}_to_${to}` : "";
    const payments = (await listPayments()).filter((p) => !wanted || (dateIST(p.paidAt) >= from && dateIST(p.paidAt) <= to));
    const rows = payments.map((p) => [p.id, p.clientId, p.clientName, p.amount, p.method, p.upiName, p.upiId,
      p.paidAt, p.reference, p.status, p.recordedBy, p.createdAt]);
    await audit(user, "export.payments", "export", "payments");
    return new NextResponse(
      toCsv(["Payment ID", "Client ID", "Client", "Amount", "Method", "UPI name", "UPI ID", "Paid at",
        "Reference", "Status", "Recorded by", "Created at"], rows),
      { headers: { ...CSV_HEADERS, "Content-Disposition": `attachment; filename="payments-${wanted || date}.csv"` } },
    );
  }

  return NextResponse.json({ error: "Not found" }, { status: 404 });
}
