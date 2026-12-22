export type AiErrorCategory =
  | "not_configured" | "limit" | "auth" | "rate_limit" | "timeout" | "unavailable" | "bad_request" | "refused" | "invalid_output";

const MESSAGES: Record<AiErrorCategory, string> = {
  not_configured: "No AI provider is configured.",
  limit: "The AI usage limit has been reached. It resets tomorrow (daily) or next month (monthly).",
  auth: "The AI provider rejected the server's credentials. Ask the owner to check the configuration.",
  rate_limit: "The AI provider is busy (rate limit). Try again in a minute.",
  timeout: "The AI provider did not answer in time. Try again.",
  unavailable: "The AI provider could not be reached. Try again later.",
  bad_request: "The AI provider could not process this request. Ask the owner to check the model setting.",
  refused: "The AI provider declined this request.",
  invalid_output: "The AI answer did not pass the safety checks, so it was discarded.",
};

export interface AiUsage { model: string; inputTokens: number; outputTokens: number }

/** Carries only a category: provider error bodies are never shown to users or written to the log. */
export class AiError extends Error {
  constructor(readonly category: AiErrorCategory, readonly usage?: AiUsage) {
    super(MESSAGES[category]);
  }
}
