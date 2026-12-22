import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { isManager } from "@/lib/permissions";
import { CSV_TEMPLATE } from "@/lib/import";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isManager(user)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  return new NextResponse(CSV_TEMPLATE, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="clients-import-template.csv"',
      "Cache-Control": "no-store",
    },
  });
}
