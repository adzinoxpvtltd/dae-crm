import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { listClients } from "@/lib/db";
import { canViewClient } from "@/lib/permissions";

export const dynamic = "force-dynamic";

/** The clients this user may open, for the command search. Same visibility rule as the client list. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const clients = (await listClients())
    .filter((c) => canViewClient(user, c))
    .map((c) => ({ id: c.id, name: c.name, business: c.business, mobile: c.mobile, status: c.status }));
  return NextResponse.json({ clients }, { headers: { "Cache-Control": "no-store" } });
}
