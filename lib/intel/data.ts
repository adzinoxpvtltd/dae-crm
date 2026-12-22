import "server-only";
import { listClients, listNotes, listPayments, listReminders } from "../db";
import { canViewClient } from "../permissions";
import type { User } from "../types";
import type { IntelData } from "./insights";

/** Every record the signed-in user may see, and nothing else. All intelligence starts from here. */
export async function visibleData(user: User): Promise<IntelData> {
  const [clients, payments, reminders, notes] = await Promise.all([listClients(), listPayments(), listReminders(), listNotes()]);
  const mine = clients.filter((c) => canViewClient(user, c));
  const ids = new Set(mine.map((c) => c.id));
  return {
    clients: mine,
    payments: payments.filter((p) => ids.has(p.clientId)),
    reminders: reminders.filter((r) => ids.has(r.clientId)),
    notes: notes.filter((n) => ids.has(n.clientId)),
  };
}
