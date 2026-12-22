import assert from "node:assert/strict";
import { test } from "node:test";
import { readAiConfig } from "../lib/intel/ai/config";
import { AiError } from "../lib/intel/ai/errors";
import { anthropicProvider } from "../lib/intel/ai/provider";
import { draftRequest, fillPlaceholders, parseDraft, parseSummary, redact, summaryRequest, templateDraft, PURPOSES, LANGUAGES, type Purpose, type Language } from "../lib/intel/ai/tasks";
import { AUTOMATIONS, automationById, automationState, failedAttempts, handledKeys } from "../lib/intel/automations";
import { anomalies, buildInsights, clientIntelligence, followUps, monthlyCollections, monthToDate, overdueList, reminderFollowThrough, type IntelData } from "../lib/intel/insights";
import { estimateCost, limitCounts, totals, usageRows } from "../lib/intel/usage";
import { summarizeClient } from "../lib/finance";
import type { Client, Payment, Reminder } from "../lib/types";

const TODAY = "2026-12-20";
const client = (id: string, over: Partial<Client> = {}): Client => ({
  id, name: `Name ${id}`, mobile: "9876543210", whatsapp: "", email: "", business: "", service: "",
  billingType: "one-time", monthlyAmount: 0, totalAmount: 1000, setupAt: "", dueDate: "2026-12-01", assignedTo: "U2", notes: "",
  status: "active", createdBy: "U2", createdAt: "2026-09-01T10:00:00+05:30", updatedAt: "", rateHistory: [], pauses: [], closedOn: "", gstin: "",
  ...over,
});
const payment = (id: string, clientId: string, amount: number, date: string, over: Partial<Payment> = {}): Payment => ({
  id, clientId, clientName: `Name ${clientId}`, amount, method: "UPI", upiId: "", upiName: "", paidAt: `${date}T10:00:00+05:30`,
  reference: "", notes: "", status: "valid", voidReason: "", voidedBy: "", idempotencyKey: id, recordedBy: "U1",
  createdAt: `${date}T10:00:00+05:30`, editedBy: "", editedAt: "", invoiceNo: "", ...over,
});
const reminder = (id: string, clientId: string, status: Reminder["status"], dueDate = "2026-12-01", over: Partial<Reminder> = {}): Reminder => ({
  id, clientId, clientName: `Name ${clientId}`, mobile: "9876543210", dueDate, message: "m", status, requestedBy: "U2",
  approvedBy: "", approvedAt: "", sentBy: "", sentAt: "", createdAt: "2026-12-10T10:00:00+05:30", ...over,
});
const data = (over: Partial<IntelData> = {}): IntelData => ({ clients: [], payments: [], reminders: [], notes: [], ...over });

test("empty records give no insights, follow-ups or flags", () => {
  assert.deepEqual(buildInsights(data(), TODAY), []);
  assert.deepEqual(followUps(data(), TODAY), []);
  assert.deepEqual(anomalies(data(), TODAY), []);
  assert.equal(monthToDate(data(), TODAY), null);
});

test("overdue figures equal the finance calculation, with rounding", () => {
  const clients = [client("A", { totalAmount: 100.1 }), client("B", { totalAmount: 200.2 })];
  const payments = [payment("P1", "A", 0.2, "2026-11-01")];
  const list = overdueList(data({ clients, payments }), TODAY);
  for (const x of list) assert.equal(x.s.outstanding, summarizeClient(x.c, payments.filter((p) => p.clientId === x.c.id), TODAY).outstanding);
  const insight = buildInsights(data({ clients, payments }), TODAY).find((i) => i.id === "overdue-concentration")!;
  assert.match(insight.title, /300\.1/);
  for (const key of ["title", "explanation", "period", "method", "limitations"] as const) assert.ok(insight[key]);
  assert.ok(insight.data.length && insight.action.href);
});

test("insights never change the records they read", () => {
  const d = data({ clients: [client("A")], payments: [payment("P1", "A", 100, "2026-12-02")], reminders: [reminder("R1", "A", "Pending")] });
  const before = JSON.stringify(d);
  buildInsights(d, TODAY); followUps(d, TODAY); anomalies(d, TODAY); clientIntelligence(d.clients[0], d, TODAY);
  assert.equal(JSON.stringify(d), before);
});

test("month comparison needs three earlier payments and compares the same days", () => {
  const clients = [client("A", { totalAmount: 100000 })];
  const prev = [1, 2, 3].map((n) => payment(`P${n}`, "A", 100, `2026-11-0${n}`));
  const later = payment("P4", "A", 5000, "2026-11-25"); // after day 20: must not count
  const now = payment("P5", "A", 600, "2026-12-05");
  const few = buildInsights(data({ clients, payments: [prev[0], now] }), TODAY);
  assert.ok(!few.some((i) => i.id === "collections-mtd"));
  const mtd = monthToDate(data({ clients, payments: [...prev, later, now] }), TODAY)!;
  assert.deepEqual([mtd.before, mtd.now, mtd.pct], [300, 600, 100]);
});

test("voided payments stay out; money received from archived clients counts, as on the dashboard", () => {
  const clients = [client("A"), client("Z", { status: "archived" })];
  const payments = [payment("P1", "A", 100, "2026-12-02"), payment("P2", "A", 900, "2026-12-02", { status: "void" }), payment("P3", "Z", 700, "2026-12-02")];
  const m = monthlyCollections(data({ clients, payments }), 1, Date.parse(`${TODAY}T12:00:00+05:30`));
  assert.equal(m[0].received, 800);
});

test("reminder follow-through needs a full window and five reminders", () => {
  const sent = (n: number, at: string) => reminder(`R${n}`, `C${n}`, "Sent", "2026-11-01", { sentAt: `${at}T10:00:00+05:30` });
  const reminders = [1, 2, 3, 4, 5].map((n) => sent(n, "2026-11-10")).concat(sent(6, "2026-12-19"));
  const payments = [payment("P1", "C1", 1, "2026-11-12"), payment("P2", "C2", 1, "2026-11-30")];
  assert.deepEqual(reminderFollowThrough(data({ reminders, payments }), TODAY), { sent: 5, followed: 1, windowDays: 7 });
});

test("follow-ups do not propose a second reminder and keep the approval state", () => {
  const clients = [client("A"), client("B")];
  const list = followUps(data({ clients, reminders: [reminder("R1", "A", "Pending")] }), TODAY);
  assert.equal(list.find((f) => f.clientId === "A")!.timing, "Waiting for approval");
  assert.equal(list.find((f) => f.clientId === "B")!.reminder, null);
});

test("client view links records and shows risk only with evidence", () => {
  const long = client("A", { dueDate: "2026-09-01" });
  const fresh = client("B", { dueDate: "2026-12-15" });
  const d = data({ clients: [long, fresh], payments: [payment("P1", "A", 10, "2026-09-02"), payment("P2", "B", 10, "2026-12-02")] });
  const a = clientIntelligence(long, d, TODAY);
  assert.equal(a.risks.length, 1);
  assert.equal(a.payments.length, 1, "only this client's payments");
  assert.ok(a.timeline.every((e) => e.href));
  assert.equal(clientIntelligence(fresh, d, TODAY).risks.length, 0);
});

test("automations only propose; duplicates, handled items and disabled state", () => {
  const input = { clients: [client("A")], payments: [], reminders: [], notes: [], lastBackupAt: "", today: TODAY };
  const overdue = automationById("overdue-reminder")!;
  const [p] = overdue.evaluate(input);
  assert.equal(p.kind, "create-reminder");
  assert.deepEqual(overdue.evaluate(input), overdue.evaluate(input), "same input, same keys");
  assert.equal(overdue.evaluate({ ...input, reminders: [reminder("R1", "A", "Pending")] }).length, 0);
  assert.ok(handledKeys([{ at: "", action: "automation.approved", entityId: p.key, detail: "" }]).has(p.key));
  assert.equal(failedAttempts([1, 2, 3].map(() => ({ at: "", action: "automation.failed", entityId: p.key, detail: "" })), p.key), 3);
  assert.equal(automationState("overdue-reminder", undefined, [], 0).status, "Draft");
  assert.equal(automationState("overdue-reminder", "off", [], 3).status, "Disabled");
  assert.equal(automationState("overdue-reminder", "on", [], 3).status, "Awaiting approval");
  const now = Date.now();
  const log = [{ at: new Date(now - 1000).toISOString(), action: "automation.run_started", entityId: "overdue-reminder", detail: "" }];
  assert.equal(automationState("overdue-reminder", "on", log, 0, now).running, true);
  assert.equal(automationState("overdue-reminder", "on", log, 0, now + 10 * 60_000).running, false);
});

test("backup, new client, payment and approval triggers", () => {
  const base = { clients: [client("N", { createdAt: `${TODAY}T09:00:00+05:30` })], payments: [payment("P1", "N", 5, TODAY)], reminders: [reminder("R1", "N", "Pending")], notes: [], lastBackupAt: "", today: TODAY };
  const found = Object.fromEntries(AUTOMATIONS.map((a) => [a.id, a.evaluate(base).length]));
  assert.deepEqual([found["new-client"], found["payment-recorded"], found["approval-pending"], found["backup-status"]], [1, 1, 1, 1]);
  assert.equal(automationById("backup-status")!.evaluate({ ...base, lastBackupAt: `${TODAY}T08:00:00+05:30` }).length, 0);
});

// ---------- AI ----------

test("AI stays off without both provider and key; base URL must be safe", () => {
  assert.equal(readAiConfig({}).config, null);
  assert.equal(readAiConfig({ AI_API_KEY: "k" }).config, null);
  assert.equal(readAiConfig({ ANTHROPIC_API_KEY: "k" }).config, null);
  assert.equal(readAiConfig({ AI_PROVIDER: "other", AI_API_KEY: "k" }).config, null);
  assert.equal(readAiConfig({ AI_PROVIDER: "anthropic", AI_API_KEY: "k", AI_BASE_URL: "http://example.com" }).config, null);
  assert.equal(readAiConfig({ AI_PROVIDER: "anthropic", AI_API_KEY: "k", AI_BASE_URL: "http://127.0.0.1:1", NODE_ENV: "production" }).config, null);
  const c = readAiConfig({ AI_PROVIDER: "anthropic", AI_API_KEY: "k" }).config!;
  assert.deepEqual([c.model, c.priceIn, c.dailyPerUser], ["claude-opus-5-6", null, 20]);
});

const cfg = readAiConfig({ AI_PROVIDER: "anthropic", AI_API_KEY: "test-key", AI_TIMEOUT_MS: "1000" }).config!;
const answer = (over: object = {}) => ({ model: "claude-opus-5-6", stop_reason: "end_turn", content: [{ type: "text", text: '{"message":"Hello {{name}}, welcome to our course."}' }], usage: { input_tokens: 11, output_tokens: 7 }, ...over });
const fake = (...replies: (number | object | "hang" | "down")[]) => {
  const calls: { url: string; init: RequestInit }[] = [];
  const f = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const r = replies[Math.min(calls.length - 1, replies.length - 1)];
    if (r === "down") throw new TypeError("network");
    // the timer keeps the process alive: the timeout signal alone does not, unlike a real open socket
    if (r === "hang") return new Promise((_, reject) => {
      const alive = setTimeout(() => {}, 10_000);
      init.signal!.addEventListener("abort", () => { clearTimeout(alive); reject(new Error("aborted")); });
    });
    return typeof r === "number" ? new Response("secret provider detail", { status: r }) : new Response(JSON.stringify(r), { status: 200 });
  }) as unknown as typeof fetch;
  return { f, calls };
};
const request = draftRequest({ purpose: "welcome", language: "english", instruction: "" });
const fails = async (f: typeof fetch, category: string) =>
  assert.rejects(anthropicProvider(cfg, f, 1).complete(request), (e: unknown) => {
    assert.ok(e instanceof AiError);
    assert.equal(e.category, category);
    assert.doesNotMatch(e.message, /secret provider detail|test-key/);
    return true;
  });

test("provider: request shape, key only in the header, usage as reported", async () => {
  const { f, calls } = fake(answer());
  const res = await anthropicProvider(cfg, f, 1).complete(request);
  assert.deepEqual(res.usage, { model: "claude-opus-5-6", inputTokens: 11, outputTokens: 7 });
  const body = JSON.parse(String(calls[0].init.body));
  assert.equal(body.output_config.format.type, "json_schema");
  assert.equal(body.temperature, undefined);
  assert.equal(body.tools, undefined);
  assert.ok(!String(calls[0].init.body).includes("test-key"));
  assert.equal((calls[0].init.headers as Record<string, string>)["x-api-key"], "test-key");
});

test("provider: failures, retry limit, timeout and bad answers", async () => {
  const limited = fake(429);
  await fails(limited.f, "rate_limit");
  assert.equal(limited.calls.length, 2, "one retry only");
  const recovered = fake(529, answer());
  await anthropicProvider(cfg, recovered.f, 1).complete(request);
  assert.equal(recovered.calls.length, 2);
  const denied = fake(401);
  await fails(denied.f, "auth");
  assert.equal(denied.calls.length, 1, "no retry for bad credentials");
  await fails(fake(400).f, "bad_request");
  await fails(fake("down").f, "unavailable");
  await fails(fake("hang").f, "timeout");
  await fails(fake(answer({ stop_reason: "refusal", content: [] })).f, "refused");
  await fails(fake(answer({ stop_reason: "max_tokens" })).f, "invalid_output");
  await fails(fake(answer({ content: [{ type: "text", text: "not json" }] })).f, "invalid_output");
  await fails(fake(answer({ content: [] })).f, "invalid_output");
});

test("draft answers are validated", () => {
  const ok = "Hello {{name}}, {{amount}} is due on {{due_date}}. Thank you.";
  assert.equal(parseDraft({ message: ok }, "payment_reminder"), ok);
  for (const bad of [
    { message: "Hello {{name}}, please pay Rs 5000 now {{amount}} {{due_date}}" },
    { message: "Hello {{name}}, pay {{amount}} by {{due_date}} at http://evil.test" },
    { message: "Hello {{name}}, {{amount}} {{due_date}} {{password}}" },
    { message: "Hello {{name}}, mail a@b.co {{amount}} {{due_date}}" },
    { message: "Hello {{name}}, <script>x</script> {{amount}} {{due_date}}" },
    { message: "Hello {{name}}, amount missing {{due_date}}" },
    { message: "x".repeat(900) },
    { message: ok, action: "send" },
    { send: true }, null, "text",
  ]) assert.throws(() => parseDraft(bad, "payment_reminder"), AiError, JSON.stringify(bad)?.slice(0, 60));
});

test("personal details do not go to the provider", () => {
  const r = draftRequest({ purpose: "follow_up", language: "hinglish", instruction: "Call +91 98765 43210 or a@b.com https://x.test and be kind" });
  assert.doesNotMatch(r.user, /98765|a@b\.com|x\.test/);
  assert.match(r.user, /be kind/);
  assert.equal(redact("a".repeat(500)).length, 300);
});

test("summary answers may only use known ids and known numbers", () => {
  const obs = [{ id: "overdue-concentration", title: "₹1,500 is overdue across 2 clients", explanation: "", period: "As of 20 Dec 2026", limitations: "" }];
  const good = { summary: "₹1,500 is overdue across 2 clients.", priorities: [{ insightId: "overdue-concentration", why: "Money is waiting." }] };
  assert.deepEqual(parseSummary(good, obs), good);
  assert.throws(() => parseSummary({ ...good, summary: "Expect ₹9,000 next month from them." }, obs), AiError);
  assert.throws(() => parseSummary({ ...good, priorities: [{ insightId: "delete-client", why: "Do it now." }] }, obs), AiError);
  assert.ok(!summaryRequest(obs).user.includes("Name A"));
});

test("templates cover every type and language, and filling is literal", () => {
  for (const p of Object.keys(PURPOSES) as Purpose[]) for (const l of Object.keys(LANGUAGES) as Language[]) assert.ok(templateDraft(p, l).includes("{{name}}"));
  assert.equal(fillPlaceholders("Hi {{name}} {{other}}", { name: "{{amount}} $& A" }), "Hi {{amount}} $& A {{other}}");
});

test("usage is read from the log, limits and cost are not invented", () => {
  const row = (userId: string, at: string, detail: string) => ({ id: "L", at, userId, userName: userId, action: "ai.request", entity: "ai", entityId: "draft", detail });
  const log = [
    row("U1", `${TODAY}T10:00:00+05:30`, '{"status":"ok","in":10,"out":5}'),
    row("U1", "2026-12-01T10:00:00+05:30", '{"status":"error","error":"timeout"}'),
    row("U2", `${TODAY}T10:00:00+05:30`, "broken"),
  ];
  assert.deepEqual(limitCounts(log, "U1", TODAY), { userToday: 1, month: 2 });
  assert.deepEqual(totals(usageRows(log)), { requests: 2, failures: 1, inputTokens: 10, outputTokens: 5, cost: null });
  assert.equal(estimateCost(1000, 1000, null, 20), undefined);
  assert.equal(estimateCost(1_000_000, 500_000, 4, 20), 14);
});

test("audit fixes: old sent reminder, backup dismissal, private words, links, units", () => {
  const input = { clients: [client("A")], payments: [], reminders: [reminder("R1", "A", "Sent", "2026-12-01", { sentAt: "2026-12-05T10:00:00+05:30" })], notes: [], lastBackupAt: "", today: TODAY };
  const [again] = automationById("overdue-reminder")!.evaluate(input);
  assert.match(again.key, /after-R1$/);
  assert.equal(automationById("overdue-reminder")!.evaluate({ ...input, today: "2026-12-08" }).length, 0);
  const backup = (today: string) => automationById("backup-status")!.evaluate({ ...input, today })[0].key;
  assert.notEqual(backup("2026-12-20"), backup("2026-12-30"));

  const sent = redact("Mention Ravi Sharma of Sharma Traders, 98765.43210, be kind", ["Ravi Sharma", "Sharma Traders"]);
  assert.doesNotMatch(sent, /ravi|sharma|traders|43210/i);
  assert.match(sent, /be kind/);
  assert.throws(() => parseDraft({ message: "Hello {{name}}, go to pay-now.example.com/x today" }, "welcome"), AiError);

  const obs = [
    { id: "a", title: "3 new clients in the last 30 days", explanation: "", period: "", limitations: "" },
    { id: "b", title: "₹500 is overdue", explanation: "", period: "", limitations: "" },
  ];
  const summary = "Please look at the items below.";
  for (const why of ["Collections fell 30% lately.", "There is ₹500 waiting."]) {
    assert.throws(() => parseSummary({ summary, priorities: [{ insightId: "a", why }] }, obs), AiError, why);
  }
});
