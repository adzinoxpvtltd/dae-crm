/**
 * AI provider settings, from server environment variables only. Nothing is sent anywhere unless both
 * AI_PROVIDER and AI_API_KEY are set, so a stray key in the environment does not switch AI on.
 */
export interface AiConfig {
  provider: "anthropic";
  apiKey: string;
  model: string;
  baseUrl: string;
  timeoutMs: number;
  dailyPerUser: number;
  monthlyTotal: number;
  /** USD per million tokens, only when the owner has configured it. */
  priceIn: number | null;
  priceOut: number | null;
}

type Env = Record<string, string | undefined>;

export const DEFAULT_MODEL = "claude-opus-5-6";
export const SUPPORTED_PROVIDERS = ["anthropic"] as const;

const positive = (v: string | undefined, fallback: number, max: number) => {
  const n = Number(v);
  return v !== undefined && v.trim() !== "" && Number.isFinite(n) && n >= 0 ? Math.min(n, max) : fallback;
};
const price = (v: string | undefined) => (v && Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : null);

/** The key must only travel over HTTPS. Plain HTTP is accepted for a local test server outside production. */
function safeBaseUrl(raw: string | undefined, env: Env): string | null {
  if (!raw) return "https://api.anthropic.com";
  try {
    const u = new URL(raw);
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
    if (u.protocol === "https:" || (u.protocol === "http:" && local && env.NODE_ENV !== "production")) return raw.replace(/\/+$/, "");
  } catch { /* not a URL */ }
  return null;
}

export function readAiConfig(env: Env = process.env): { config: AiConfig } | { config: null; reason: string } {
  const provider = env.AI_PROVIDER?.trim().toLowerCase();
  const apiKey = env.AI_API_KEY?.trim();
  if (!provider) return { config: null, reason: "AI_PROVIDER is not set." };
  if (provider !== "anthropic") return { config: null, reason: "AI_PROVIDER is not a supported provider. Supported: anthropic." };
  if (!apiKey) return { config: null, reason: "AI_API_KEY is not set." };
  const baseUrl = safeBaseUrl(env.AI_BASE_URL?.trim(), env);
  if (!baseUrl) return { config: null, reason: "AI_BASE_URL must be an https address." };
  return {
    config: {
      provider,
      apiKey,
      baseUrl,
      model: env.AI_MODEL?.trim() || DEFAULT_MODEL,
      timeoutMs: Math.max(1000, positive(env.AI_TIMEOUT_MS, 30_000, 60_000)),
      dailyPerUser: positive(env.AI_DAILY_LIMIT_PER_USER, 20, 1000),
      monthlyTotal: positive(env.AI_MONTHLY_LIMIT, 500, 100_000),
      priceIn: price(env.AI_PRICE_INPUT_PER_MTOK),
      priceOut: price(env.AI_PRICE_OUTPUT_PER_MTOK),
    },
  };
}
