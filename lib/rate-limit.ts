import "server-only";
import { headers } from "next/headers";

/**
 * Attempt limiter for login and password-reset requests.
 *
 * With a shared Redis (Upstash, or Vercel KV which uses the same REST API) the counters are shared by every
 * server instance, so the limit also holds on Vercel where each request may run on a different instance.
 * Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN (or KV_REST_API_URL and KV_REST_API_TOKEN).
 * Without them it falls back to counters in this server's memory, which only slow down an attacker per instance.
 */
const memory = new Map<string, { n: number; reset: number }>();

function memoryHit(key: string, windowSec: number): number {
  const now = Date.now();
  if (memory.size > 5000) for (const [k, v] of memory) if (v.reset < now) memory.delete(k);
  const hit = memory.get(key);
  if (!hit || hit.reset < now) {
    memory.set(key, { n: 1, reset: now + windowSec * 1000 });
    return 1;
  }
  hit.n += 1;
  return hit.n;
}

async function redisHit(key: string, windowSec: number): Promise<number | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  try {
    const res = await fetch(`${url.replace(/\/$/, "")}/pipeline`, {
      method: "POST",
      cache: "no-store",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify([["INCR", key], ["EXPIRE", key, String(windowSec), "NX"]]),
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) return null;
    const out = (await res.json()) as { result?: number }[];
    return typeof out[0]?.result === "number" ? out[0].result : null;
  } catch {
    return null; // Redis down: fall back to memory rather than locking everybody out
  }
}

/** Counts one attempt for `key` and returns true when more than `limit` happened within `windowSec`. */
export async function tooManyAttempts(key: string, limit: number, windowSec: number): Promise<boolean> {
  const count = (await redisHit(`rl:${key}`, windowSec)) ?? memoryHit(key, windowSec);
  return count > limit;
}

/** Caller address. Vercel sets x-vercel-forwarded-for itself, so unlike x-forwarded-for it cannot be spoofed there. */
export async function clientIp(): Promise<string> {
  const h = await headers();
  return (
    h.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip")?.trim() ||
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
}
