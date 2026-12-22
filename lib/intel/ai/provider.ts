/**
 * Provider adapters. The rest of the app only knows AiProvider, so another provider is one more adapter.
 * Server side only: the API key is read from the environment and never reaches the browser.
 */
import type { AiConfig } from "./config";
import { AiError, type AiUsage } from "./errors";

export interface AiRequest {
  system: string;
  user: string;
  /** JSON Schema the answer has to follow. The answer is still validated by the caller. */
  schema: Record<string, unknown>;
  maxTokens: number;
}

export interface AiProvider {
  complete(request: AiRequest): Promise<{ data: unknown; usage: AiUsage }>;
}

type Fetch = typeof fetch;

/** Models for which the API accepts server-side fallback after a safety refusal. */
const HAS_FALLBACK = /^claude-(fable-5-[12]|opus-5(-[56])?|sonnet-5-[56])$/;
const RETRYABLE = new Set([429, 500, 502, 503, 529]);

export function anthropicProvider(config: AiConfig, fetcher: Fetch = fetch, retryDelayMs = 1000): AiProvider {
  return {
    async complete({ system, user, schema, maxTokens }) {
      const fallback = HAS_FALLBACK.test(config.model);
      const body = JSON.stringify({
        model: config.model,
        max_tokens: maxTokens,
        system,
        messages: [{ role: "user", content: user }],
        output_config: {
          format: { type: "json_schema", schema },
          ...(config.model.startsWith("claude-haiku-4") ? {} : { effort: "low" }),
        },
        ...(fallback ? { fallbacks: "default" } : {}),
      });
      const headers: Record<string, string> = {
        "content-type": "application/json",
        "x-api-key": config.apiKey,
        "anthropic-version": "2026-10-21",
        ...(fallback ? { "anthropic-beta": "server-side-fallback-2026-07-01" } : {}),
      };
      const deadline = AbortSignal.timeout(config.timeoutMs); // one budget for both attempts

      let response: Response | null = null;
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          response = await fetcher(`${config.baseUrl}/v1/messages`, { method: "POST", headers, body, signal: deadline, cache: "no-store", redirect: "error" });
        } catch {
          if (deadline.aborted) throw new AiError("timeout");
          response = null;
        }
        if (response && !RETRYABLE.has(response.status)) break;
        if (attempt === 2) break;
        const wait = Number(response?.headers.get("retry-after")) * 1000;
        if (wait > 5000) break; // the user is waiting: report the limit instead of holding the request
        await new Promise((r) => setTimeout(r, wait > 0 ? wait : retryDelayMs));
      }

      if (!response) throw new AiError("unavailable");
      if (response.status === 401 || response.status === 403) throw new AiError("auth");
      if (response.status === 429) throw new AiError("rate_limit");
      if (response.status >= 500) throw new AiError("unavailable");
      if (!response.ok) throw new AiError("bad_request");

      let json: {
        model?: unknown; stop_reason?: unknown;
        content?: { type?: unknown; text?: unknown }[];
        usage?: { input_tokens?: unknown; output_tokens?: unknown };
      };
      try {
        json = await response.json();
      } catch {
        throw new AiError(deadline.aborted ? "timeout" : "invalid_output");
      }
      const usage: AiUsage = {
        model: typeof json.model === "string" ? json.model.slice(0, 60) : config.model,
        inputTokens: Number(json.usage?.input_tokens) || 0,
        outputTokens: Number(json.usage?.output_tokens) || 0,
      };
      if (json.stop_reason === "refusal") throw new AiError("refused", usage);
      if (json.stop_reason !== "end_turn") throw new AiError("invalid_output", usage);
      const text = Array.isArray(json.content) ? [...json.content].reverse().find((b) => b?.type === "text")?.text : undefined;
      if (typeof text !== "string" || text.length > 8000) throw new AiError("invalid_output", usage);
      try {
        return { data: JSON.parse(text), usage };
      } catch {
        throw new AiError("invalid_output", usage);
      }
    },
  };
}
