import "server-only";
import { auditNow, listAudit } from "../../db";
import { todayIST } from "../../utils";
import type { User } from "../../types";
import { AI_ACTION, estimateCost, limitCounts, type UsageRecord } from "../usage";
import { readAiConfig } from "./config";
import { AiError, type AiUsage } from "./errors";
import { anthropicProvider, type AiRequest } from "./provider";

/** Requests started by this server instance that are not in the audit log yet. */
const inFlight = new Map<string, number>();

/**
 * One AI request with limits and logging. `parse` is the only way an answer gets out,
 * so an unchecked answer can never reach the page.
 */
export async function runAi<T>(user: User, feature: string, request: AiRequest, parse: (data: unknown) => T): Promise<T> {
  const read = readAiConfig();
  if (!read.config) throw new AiError("not_configured");
  const config = read.config;
  if (request.user.length + request.system.length > 12_000) throw new AiError("bad_request");

  const counts = limitCounts(await listAudit(), user.id, todayIST());
  const mine = inFlight.get(user.id) ?? 0;
  const everyone = [...inFlight.values()].reduce((a, b) => a + b, 0);
  if (counts.userToday + mine >= config.dailyPerUser || counts.month + everyone >= config.monthlyTotal) throw new AiError("limit");
  inFlight.set(user.id, mine + 1);

  const started = Date.now();
  let usage: AiUsage | undefined;
  let failure: AiError | undefined;
  try {
    const answer = await anthropicProvider(config).complete(request);
    usage = answer.usage;
    return parse(answer.data);
  } catch (e) {
    failure = e instanceof AiError ? e : new AiError("unavailable");
    usage ??= failure.usage;
    throw failure;
  } finally {
    const record: UsageRecord = {
      status: failure ? "error" : "ok",
      ...(failure ? { error: failure.category } : { review: "required" as const }),
      model: usage?.model ?? config.model,
      ...(usage ? { in: usage.inputTokens, out: usage.outputTokens, cost: estimateCost(usage.inputTokens, usage.outputTokens, config.priceIn, config.priceOut) } : {}),
      ms: Date.now() - started,
    };
    try {
      await auditNow(user, AI_ACTION, "ai", feature, JSON.stringify(record));
      inFlight.set(user.id, Math.max(0, (inFlight.get(user.id) ?? 1) - 1));
    } catch {
      console.error("AI usage could not be logged"); // stays counted in memory, so the limit still holds
    }
  }
}
