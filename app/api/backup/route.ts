import { NextResponse } from "next/server";
import { strToU8, zipSync } from "fflate";
import { getCurrentUser } from "@/lib/auth";
import { audit } from "@/lib/db";
import { TABS, type TabName } from "@/lib/schema";
import { readTab } from "@/lib/sheets";
import { todayIST, toCsv } from "@/lib/utils";

export const dynamic = "force-dynamic";

/** Columns that never leave the database, not even in a backup. */
const SECRET_COLUMNS = new Set(["passwordHash"]);

/** Owner only: a ZIP with one CSV per sheet tab (password hashes are left out). */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "owner") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const files: Record<string, Uint8Array> = {};
  const tabs = Object.keys(TABS) as TabName[];
  const data = await Promise.all(tabs.map((t) => readTab(t))); // one batched Sheets call
  tabs.forEach((tab, i) => {
    const columns = TABS[tab].filter((c) => !SECRET_COLUMNS.has(c));
    const rows = data[i].map((r) => columns.map((c) => r.data[c] ?? ""));
    // BOM so Excel opens the CSV with the right encoding (Hindi names, rupee sign).
    files[`${tab}.csv`] = strToU8("﻿" + toCsv([...columns], rows));
  });
  const stamp = todayIST();
  files["README.txt"] = strToU8(
    `Digital Ads Expert CRM backup, ${stamp}\r\nOne CSV per sheet tab. Password hashes are not included.\r\n`,
  );
  await audit(user, "backup.download", "backup", stamp);

  return new NextResponse(new Uint8Array(zipSync(files)), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="dae-crm-backup-${stamp}.zip"`,
      "Cache-Control": "no-store",
    },
  });
}
