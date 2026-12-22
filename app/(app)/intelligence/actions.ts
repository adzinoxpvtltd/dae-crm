"use server";

import { requireManager, requireUser } from "@/lib/auth";
import { getClient, listPayments } from "@/lib/db";
import { safeMessage } from "@/lib/errors";
import { summarizeClient } from "@/lib/finance";
import { AiError } from "@/lib/intel/ai/errors";
import { runAi } from "@/lib/intel/ai/service";
import {
  LANGUAGES, PURPOSES, draftRequest, fillPlaceholders, parseDraft, parseSummary, summaryRequest, templateDraft,
  type Language, type Purpose, type Values,
} from "@/lib/intel/ai/tasks";
import { visibleData } from "@/lib/intel/data";
import { buildInsights } from "@/lib/intel/insights";
import { canViewClient } from "@/lib/permissions";
import { getSettings } from "@/lib/settings";
import { dateIST, formatDate, formatINR, serviceName } from "@/lib/utils";

export interface DraftState {
  error?: string;
  notice?: string;
  draft?: { id: number; text: string; source: "ai" | "template"; purpose: Purpose; clientId: string; clientName: string; mobile: string };
}

export async function draftMessageAction(_prev: DraftState, fd: FormData): Promise<DraftState> {
  const user = await requireUser();
  const purpose = String(fd.get("purpose") ?? "") as Purpose;
  const language = String(fd.get("language") ?? "") as Language;
  if (!Object.hasOwn(PURPOSES, purpose) || !Object.hasOwn(LANGUAGES, language)) return { error: "Choose a message type and language." };
  const useAi = fd.get("mode") === "ai";
  try {
    const client = await getClient(String(fd.get("clientId") ?? ""));
    if (!client || !canViewClient(user, client)) return { error: "Choose a client." };
    const [payments, settings] = await Promise.all([listPayments(), getSettings()]);
    const mine = payments.filter((p) => p.clientId === client.id);
    const values: Values = { name: client.name, business: settings.businessName, service: serviceName(client.service) };
    if (purpose === "payment_reminder") {
      const s = summarizeClient(client, mine);
      if (s.nextAmount <= 0 || !s.nextDue) return { error: "This client has no pending payment." };
      values.amount = formatINR(s.nextAmount);
      values.due_date = formatDate(s.nextDue);
    }
    if (purpose === "payment_confirmation") {
      const last = mine.filter((p) => p.status === "valid").sort((a, b) => b.paidAt.localeCompare(a.paidAt))[0];
      if (!last) return { error: "This client has no recorded payment to confirm." };
      values.amount = formatINR(last.amount);
      values.paid_date = formatDate(dateIST(last.paidAt));
    }

    let text = "";
    let source: "ai" | "template" = "template";
    let notice: string | undefined;
    if (useAi) {
      try {
        text = await runAi(user, "draft", draftRequest({ purpose, language, instruction: String(fd.get("instruction") ?? ""), private: [client.name, client.business, client.mobile, client.whatsapp, client.email] }), (d) => parseDraft(d, purpose));
        source = "ai";
      } catch (e) {
        if (!(e instanceof AiError)) throw e;
        notice = `${e.message} A standard template is shown instead.`;
      }
    }
    if (!text) text = templateDraft(purpose, language);
    return {
      notice,
      draft: { id: Date.now(), text: fillPlaceholders(text, values), source, purpose, clientId: client.id, clientName: client.name, mobile: client.whatsapp || client.mobile },
    };
  } catch (e) {
    return { error: safeMessage(e) };
  }
}

export interface SummaryState {
  error?: string;
  summary?: string;
  priorities?: { title: string; why: string }[];
}

export async function summarizeInsightsAction(_prev: SummaryState): Promise<SummaryState> {
  const user = await requireManager();
  try {
    // Titles and explanations carry totals and counts only. Client names live in `data`, which is not sent.
    const observations = buildInsights(await visibleData(user)).map(({ id, title, explanation, period, limitations }) => ({ id, title, explanation, period, limitations }));
    if (observations.length === 0) return { error: "There is not enough data yet for a summary." };
    const result = await runAi(user, "summary", summaryRequest(observations), (d) => parseSummary(d, observations));
    return {
      summary: result.summary,
      priorities: result.priorities.map((p) => ({ title: observations.find((o) => o.id === p.insightId)!.title, why: p.why })),
    };
  } catch (e) {
    return { error: e instanceof AiError ? e.message : safeMessage(e) };
  }
}
