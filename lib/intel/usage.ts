/** AI usage, read back from the audit log. No prompts, answers or client details are stored. */
import type { AuditEntry } from "../types";
import { dateIST, todayIST } from "../utils";

export interface UsageRecord {
  status: "ok" | "error";
  error?: string;
  model?: string;
  /** Token counts exactly as the provider reported them. */
  in?: number;
  out?: number;
  /** Estimate from the configured prices, in USD. Absent when no price is configured. */
  cost?: number;
  ms?: number;
  /** Drafts are shown for review; nothing is sent by the AI feature. */
  review?: "required";
}

export interface UsageRow extends UsageRecord { at: string; userId: string; userName: string; feature: string }

export const AI_ACTION = "ai.request";

export function usageRows(log: AuditEntry[]): UsageRow[] {
  return log.filter((a) => a.action === AI_ACTION).flatMap((a) => {
    try {
      const d = JSON.parse(a.detail) as UsageRecord;
      return [{ ...d, at: a.at, userId: a.userId, userName: a.userName, feature: a.entityId }];
    } catch {
      return [];
    }
  });
}

/** Requests that count against the limits: everything that was really sent to the provider. */
export function limitCounts(log: AuditEntry[], userId: string, today = todayIST()) {
  const rows = usageRows(log);
  return {
    userToday: rows.filter((r) => r.userId === userId && dateIST(r.at) === today).length,
    month: rows.filter((r) => dateIST(r.at).startsWith(today.slice(0, 7))).length,
  };
}

export function estimateCost(inTok: number, outTok: number, priceIn: number | null, priceOut: number | null): number | undefined {
  if (priceIn === null || priceOut === null) return undefined;
  return Math.round(((inTok * priceIn + outTok * priceOut) / 1_000_000) * 1e6) / 1e6;
}

export function totals(rows: UsageRow[]) {
  const sum = (f: (r: UsageRow) => number) => rows.reduce((a, r) => a + f(r), 0);
  const costed = rows.filter((r) => r.cost !== undefined);
  return {
    requests: rows.length,
    failures: rows.filter((r) => r.status === "error").length,
    inputTokens: sum((r) => r.in ?? 0),
    outputTokens: sum((r) => r.out ?? 0),
    cost: costed.length ? costed.reduce((a, r) => a + r.cost!, 0) : null,
  };
}

export function groupBy(rows: UsageRow[], key: (r: UsageRow) => string) {
  const map = new Map<string, UsageRow[]>();
  for (const r of rows) map.set(key(r), [...(map.get(key(r)) ?? []), r]);
  return [...map.entries()].map(([name, list]) => ({ name, ...totals(list) })).sort((a, b) => b.requests - a.requests);
}
