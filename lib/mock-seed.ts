import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { parseCsv } from "./csv";
import { TABS, type TabName } from "./schema";

/**
 * Data for LOCAL UI PREVIEW ONLY (npm run dev with MOCK_SHEETS=1).
 * It is ignored when NODE_ENV is "production", so it can never run on Vercel.
 *
 * Rows come from the CSV files of a backup (Backup page, "Download backup") placed in /local-data:
 * Users.csv, Clients.csv, Payments.csv, Reminders.csv, AuditLog.csv, Notes.csv, Settings.csv.
 * A backup has no password hashes, so every user signs in locally with PREVIEW_PASSWORD
 * (override it with the MOCK_PASSWORD environment variable).
 * /local-data is git-ignored because it holds real client data.
 */
type Row = Record<string, string>;

export const PREVIEW_PASSWORD = process.env.MOCK_PASSWORD || "Preview#2026";

// MOCK_DATA_DIR wins; otherwise your own backup in /local-data; otherwise the made-up records shipped with the tests.
const OWN = path.join(process.cwd(), "local-data");
const DIR = process.env.MOCK_DATA_DIR
  ? path.resolve(process.env.MOCK_DATA_DIR)
  : fs.existsSync(path.join(OWN, "Users.csv")) ? OWN : path.join(process.cwd(), "tests", "fixtures", "demo-data");

function readTab(tab: TabName): Row[] {
  const file = path.join(DIR, `${tab}.csv`);
  if (!fs.existsSync(file)) return [];
  const [header, ...rows] = parseCsv(fs.readFileSync(file, "utf8"));
  if (!header) return [];
  return rows.map((cells) => {
    const row: Row = {};
    for (const col of TABS[tab]) {
      const i = header.indexOf(col);
      row[col] = i >= 0 ? (cells[i] ?? "") : "";
    }
    return row;
  });
}

export function seedMock(): Record<TabName, Row[]> {
  const data = Object.fromEntries((Object.keys(TABS) as TabName[]).map((t) => [t, readTab(t)])) as Record<TabName, Row[]>;
  const hash = bcrypt.hashSync(PREVIEW_PASSWORD, 4);
  for (const u of data.Users) u.passwordHash = hash;
  return data;
}
