import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { listClients, listNotes, listPayments, listReminders } from "@/lib/db";
import { groupPaymentsByClient, isLive, summarizeClient } from "@/lib/finance";
import { canViewClient, isManager } from "@/lib/permissions";
import { formatDate, formatINR, todayIST } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Tone = "ok" | "warn" | "bad" | "info";

/** What needs attention right now, for the bell in the top bar. Same data and permissions as the dashboard. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [allClients, allPayments, reminders, notes] = await Promise.all([listClients(), listPayments(), listReminders(), listNotes()]);
  const clients = allClients.filter((c) => canViewClient(user, c));
  const ids = new Set(clients.map((c) => c.id));
  const byClient = groupPaymentsByClient(allPayments.filter((p) => ids.has(p.clientId)));
  const today = todayIST();
  const sums = clients.filter(isLive).map((c) => ({ c, s: summarizeClient(c, byClient.get(c.id) ?? [], today) }));

  const overdue = sums.filter((x) => x.s.state === "Overdue");
  const dueToday = sums.filter((x) => x.s.outstanding > 0 && x.s.nextDue === today);
  const pending = isManager(user) ? reminders.filter((r) => r.status === "Pending" && ids.has(r.clientId)) : [];
  const followUps = notes.filter((n) => n.kind === "note" && n.followUpOn && !n.done && ids.has(n.clientId) && n.followUpOn <= today);
  const clientName = new Map(clients.map((c) => [c.id, c.name]));

  const pick = <T,>(list: T[], n: number) => list.slice(0, n);
  const items: { tone: Tone; text: string; href: string }[] = [
    ...pick(pending, 2).map((r) => ({ tone: "warn" as const, text: `Reminder for ${r.clientName} waits for approval`, href: `/reminders/${r.id}` })),
    ...pick([...overdue].sort((a, b) => b.s.outstanding - a.s.outstanding), 3).map((x) => ({ tone: "bad" as const, text: `${x.c.name} is overdue, ${formatINR(x.s.outstanding)} pending`, href: `/clients/${x.c.id}` })),
    ...pick(dueToday, 2).map((x) => ({ tone: "info" as const, text: `${x.c.name} is due today, ${formatINR(x.s.nextAmount)}`, href: `/clients/${x.c.id}` })),
    ...pick(followUps, 2).map((n) => ({ tone: "ok" as const, text: `Follow up with ${clientName.get(n.clientId) ?? "client"} (${formatDate(n.followUpOn)})`, href: `/clients/${n.clientId}` })),
  ];
  const count = pending.length + overdue.length + dueToday.length + followUps.length;
  return NextResponse.json({ count, more: Math.max(0, count - items.length), items }, { headers: { "Cache-Control": "no-store" } });
}
