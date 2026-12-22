import "server-only";
import { cache } from "react";
import { JWT } from "google-auth-library";
import { TABS, type TabName } from "./schema";

/**
 * Low-level Google Sheets access. Server only. Everything above this file
 * (lib/db.ts) talks in typed records, so Sheets can later be swapped for
 * Postgres/Supabase by re-implementing lib/db.ts only.
 */

export type Row = Record<string, string>;
export interface StoredRow {
  /** 1-based sheet row number (header is row 1) */
  row: number;
  data: Row;
}

export class SheetsError extends Error {}

let jwt: JWT | null = null;

function requireEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new SheetsError(`Missing environment variable ${name}`);
  return v;
}

function client(): JWT {
  if (!jwt) {
    jwt = new JWT({
      email: requireEnv("GOOGLE_SERVICE_ACCOUNT_EMAIL"),
      key: requireEnv("GOOGLE_PRIVATE_KEY").replace(/\\n/g, "\n"),
      scopes: ["https://www.googleapis.com/auth/spreadsheets"],
    });
  }
  return jwt;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const MAX_ATTEMPTS = 4;

/**
 * Calls the Sheets API. Google answers 429 when the per-minute quota is used up: those are retried with
 * exponential backoff and jitter (the request was rejected, so nothing was written). 5xx answers are retried
 * only for reads and idempotent writes (GET/PUT), never for appends, which could create a second row.
 */
async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = init.method ?? "GET";
  const idempotent = method === "GET" || method === "PUT";
  for (let attempt = 1; ; attempt++) {
    const { token } = await client().getAccessToken();
    if (!token) throw new SheetsError("Could not authenticate with Google");
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${requireEnv("GOOGLE_SHEET_ID")}${path}`;
    const res = await fetch(url, {
      ...init,
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        ...init.headers,
      },
    });
    if (res.ok) return (await res.json()) as T;
    const retryable = res.status === 429 || (idempotent && res.status >= 500 && res.status < 600);
    if (retryable && attempt < MAX_ATTEMPTS) {
      await sleep(400 * 2 ** (attempt - 1) + Math.random() * 250);
      continue;
    }
    // Log status only. Response bodies can echo request data.
    console.error(`Sheets API ${method} ${path.split("?")[0]} -> ${res.status}`);
    throw new SheetsError(`Database request failed (${res.status})`);
  }
}

function colLetter(n: number): string {
  let s = "";
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

const enc = (range: string) => encodeURIComponent(range);

/** Local UI preview only. Never active in production builds, whatever the env says. */
const MOCK = process.env.MOCK_SHEETS === "1" && process.env.NODE_ENV !== "production";
const mockStore = globalThis as unknown as { __mockSheets?: Record<TabName, Row[]> };

/** Demo mode can pretend each Sheets call is slow (MOCK_LATENCY_MS) and log the calls it makes. */
async function mockLatency(what: string): Promise<void> {
  if (process.env.MOCK_LOG_CALLS === "1") console.log(`[sheets] ${what}`);
  const ms = Number(process.env.MOCK_LATENCY_MS) || 0;
  if (ms > 0) await new Promise((r) => setTimeout(r, ms));
}

async function mockDb(): Promise<Record<TabName, Row[]>> {
  if (!mockStore.__mockSheets) mockStore.__mockSheets = (await import("./mock-seed")).seedMock();
  return mockStore.__mockSheets;
}

function parseRows(tab: TabName, values: string[][] | undefined): StoredRow[] {
  const headers = TABS[tab];
  return (values ?? []).slice(1).flatMap((cells, i) => {
    if (!cells.some((c) => c !== "")) return [];
    const data: Row = {};
    headers.forEach((h, idx) => (data[h] = cells[idx] ?? ""));
    return [{ row: i + 2, data }];
  });
}

/**
 * Short-lived cache shared by all requests of this server process. Every page used to cost at least one
 * full-tab read; with this, clicks within a few seconds reuse the last read. Any write made through this
 * file drops the tab from the cache. Reads that precede a write use `fresh` and always ask Google.
 * Another server instance can be up to TTL_MS behind, which is fine for display but never used for writes.
 */
const TTL_MS = 4_000;
const tabCache = new Map<TabName, { at: number; rows: StoredRow[] }>();

/** Bumped on every write, so a read that started before a write can never put its stale rows in the cache. */
const tabVersion = new Map<TabName, number>();

function dropCached(tab: TabName) {
  tabCache.delete(tab);
  tabVersion.set(tab, (tabVersion.get(tab) ?? 0) + 1);
}

/** One Sheets API call that reads several tabs at once. */
async function fetchTabs(tabs: TabName[], fresh = false): Promise<Map<TabName, StoredRow[]>> {
  const out = new Map<TabName, StoredRow[]>();
  if (MOCK) {
    await mockLatency(`read ${tabs.join("+")} (1 call)`);
    const db = await mockDb();
    for (const t of tabs) out.set(t, db[t].map((data, i) => ({ row: i + 2, data: { ...data } })));
    return out;
  }
  const now = Date.now();
  const missing: TabName[] = [];
  for (const t of tabs) {
    const hit = tabCache.get(t);
    if (!fresh && hit && now - hit.at < TTL_MS) out.set(t, hit.rows);
    else missing.push(t);
  }
  if (missing.length) {
    const startVersions = missing.map((t) => tabVersion.get(t) ?? 0);
    const ranges = missing.map((t) => `ranges=${enc(`${t}!A:${colLetter(TABS[t].length)}`)}`).join("&");
    const res = await api<{ valueRanges?: { values?: string[][] }[] }>(`/values:batchGet?${ranges}`);
    const readAt = Date.now();
    missing.forEach((t, i) => {
      const rows = parseRows(t, res.valueRanges?.[i]?.values);
      if ((tabVersion.get(t) ?? 0) === startVersions[i]) tabCache.set(t, { at: readAt, rows });
      out.set(t, rows);
    });
  }
  return out;
}

/**
 * Reads made while one page renders share a single request scope. Everything asked for in the
 * same moment is fetched with ONE Sheets call, and a tab is read at most once per request.
 * (Each Sheets call costs roughly half a second, so this is the biggest speed-up.)
 */
interface Scope {
  results: Map<TabName, Promise<StoredRow[]>>;
  queue: { tab: TabName; resolve: (r: StoredRow[]) => void; reject: (e: unknown) => void }[];
  scheduled: boolean;
}
const scope = cache((): Scope => ({ results: new Map(), queue: [], scheduled: false }));

function flush(sc: Scope) {
  sc.scheduled = false;
  const batch = sc.queue.splice(0);
  const tabs = [...new Set(batch.map((q) => q.tab))];
  fetchTabs(tabs).then(
    (data) => batch.forEach((q) => q.resolve(data.get(q.tab) ?? [])),
    (err) => batch.forEach((q) => q.reject(err)),
  );
}

export function readTab(tab: TabName): Promise<StoredRow[]> {
  const sc = scope();
  const hit = sc.results.get(tab);
  if (hit) return hit;
  const p = new Promise<StoredRow[]>((resolve, reject) => {
    sc.queue.push({ tab, resolve, reject });
    if (!sc.scheduled) {
      sc.scheduled = true;
      queueMicrotask(() => flush(sc));
    }
  });
  sc.results.set(tab, p);
  return p;
}

/** Always asks Google (use before a write, when row numbers must be exact). */
export async function readTabFresh(tab: TabName): Promise<StoredRow[]> {
  return (await fetchTabs([tab], true)).get(tab) ?? [];
}

/** After a write, drop what this request read so later reads see the change. */
function invalidate(tab: TabName) {
  dropCached(tab);
  try {
    scope().results.delete(tab);
  } catch {
    // scripts have no request scope
  }
}

function toCells(tab: TabName, data: Row): string[] {
  return TABS[tab].map((h) => data[h] ?? "");
}

export async function appendRow(tab: TabName, data: Row): Promise<void> {
  invalidate(tab);
  if (MOCK) {
    await mockLatency(`append ${tab}`);
    (await mockDb())[tab].push(Object.fromEntries(TABS[tab].map((h) => [h, data[h] ?? ""])));
    return;
  }
  const last = colLetter(TABS[tab].length);
  try {
    await api(`/values/${enc(`${tab}!A:${last}`)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, {
      method: "POST",
      body: JSON.stringify({ values: [toCells(tab, data)] }),
    });
  } finally {
    invalidate(tab);
  }
}

/** Appends many rows in one API call (used by bulk import). */
export async function appendRows(tab: TabName, rows: Row[]): Promise<void> {
  if (rows.length === 0) return;
  invalidate(tab);
  if (MOCK) {
    await mockLatency(`append ${tab} x${rows.length}`);
    const db = await mockDb();
    for (const data of rows) db[tab].push(Object.fromEntries(TABS[tab].map((h) => [h, data[h] ?? ""])));
    return;
  }
  const last = colLetter(TABS[tab].length);
  try {
    await api(`/values/${enc(`${tab}!A:${last}`)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, {
      method: "POST",
      body: JSON.stringify({ values: rows.map((r) => toCells(tab, r)) }),
    });
  } finally {
    invalidate(tab);
  }
}

export async function updateRow(tab: TabName, row: number, data: Row): Promise<void> {
  invalidate(tab);
  if (MOCK) {
    await mockLatency(`update ${tab}`);
    (await mockDb())[tab][row - 2] = Object.fromEntries(TABS[tab].map((h) => [h, data[h] ?? ""]));
    return;
  }
  const last = colLetter(TABS[tab].length);
  try {
    await api(`/values/${enc(`${tab}!A${row}:${last}${row}`)}?valueInputOption=RAW`, {
      method: "PUT",
      body: JSON.stringify({ values: [toCells(tab, data)] }),
    });
  } finally {
    invalidate(tab);
  }
}

/**
 * Writes only the given columns of one row, in a single call. Unlike updateRow it never touches the other
 * cells, so two people editing different fields of the same record cannot overwrite each other.
 */
export async function updateCells(tab: TabName, row: number, changes: Row): Promise<void> {
  const headers: readonly string[] = TABS[tab];
  const entries = Object.entries(changes).filter(([k]) => headers.includes(k));
  if (entries.length === 0) return;
  invalidate(tab);
  if (MOCK) {
    await mockLatency(`update cells ${tab}`);
    const target = (await mockDb())[tab][row - 2];
    if (target) for (const [k, v] of entries) target[k] = v;
    return;
  }
  try {
    await api("/values:batchUpdate", {
      method: "POST",
      body: JSON.stringify({
        valueInputOption: "RAW",
        data: entries.map(([k, v]) => ({
          range: `${tab}!${colLetter(headers.indexOf(k) + 1)}${row}`,
          values: [[v]],
        })),
      }),
    });
  } finally {
    invalidate(tab);
  }
}

/**
 * Permanently removes sheet rows (1-based row numbers, header is row 1). Rows are removed from the bottom up
 * in one request, so the numbers you pass stay valid. Row numbers of later rows shift afterwards.
 */
export async function deleteRows(tab: TabName, rows: number[]): Promise<void> {
  const targets = [...new Set(rows)].filter((r) => r >= 2).sort((a, b) => b - a);
  if (targets.length === 0) return;
  invalidate(tab);
  if (MOCK) {
    await mockLatency(`delete ${tab} x${targets.length}`);
    const db = await mockDb();
    for (const r of targets) db[tab].splice(r - 2, 1);
    return;
  }
  const meta = await api<{ sheets: { properties: { sheetId: number; title: string } }[] }>("?fields=sheets.properties(sheetId,title)");
  const sheetId = meta.sheets.find((s) => s.properties.title === tab)?.properties.sheetId;
  if (sheetId === undefined) throw new SheetsError(`Tab ${tab} not found`);
  try {
    await api("/:batchUpdate", {
      method: "POST",
      body: JSON.stringify({
        requests: targets.map((r) => ({
          deleteDimension: { range: { sheetId, dimension: "ROWS", startIndex: r - 1, endIndex: r } },
        })),
      }),
    });
  } finally {
    invalidate(tab);
  }
}

/** Creates missing tabs and (re)writes the header row of every tab. Idempotent. */
export async function ensureTabs(): Promise<{ created: string[] }> {
  if (MOCK) return { created: [] };
  const meta = await api<{ sheets: { properties: { title: string } }[] }>("?fields=sheets.properties.title");
  const existing = new Set(meta.sheets.map((s) => s.properties.title));
  const missing = (Object.keys(TABS) as TabName[]).filter((t) => !existing.has(t));
  if (missing.length) {
    await api("/:batchUpdate", {
      method: "POST",
      body: JSON.stringify({
        requests: missing.map((title) => ({
          addSheet: { properties: { title, gridProperties: { frozenRowCount: 1 } } },
        })),
      }),
    });
  }
  for (const tab of Object.keys(TABS) as TabName[]) {
    const last = colLetter(TABS[tab].length);
    await api(`/values/${enc(`${tab}!A1:${last}1`)}?valueInputOption=RAW`, {
      method: "PUT",
      body: JSON.stringify({ values: [[...TABS[tab]]] }),
    });
  }
  return { created: missing };
}
