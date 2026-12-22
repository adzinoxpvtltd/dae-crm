import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { audit, listClients, listPayments } from "@/lib/db";
import { summarizeClient } from "@/lib/finance";
import { dueInvoicePdf } from "@/lib/invoice";
import { canViewClient } from "@/lib/permissions";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const [clients, allPayments, settings] = await Promise.all([listClients(), listPayments(), getSettings()]);
  const client = clients.find((c) => c.id === id);
  if (!client || !canViewClient(user, client)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const payments = allPayments.filter((p) => p.clientId === id);
  const bytes = await dueInvoicePdf({ client, summary: summarizeClient(client, payments), settings });
  await audit(user, "invoice.download", "client", id);

  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="due-invoice-${client.id}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
