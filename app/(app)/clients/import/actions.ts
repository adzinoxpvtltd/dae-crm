"use server";

import { requireUser } from "@/lib/auth";
import { audit, createClients, listClients, listUsers } from "@/lib/db";
import { safeMessage } from "@/lib/errors";
import { clientKey, parseClientCsv, type ImportState } from "@/lib/import";
import { isManager } from "@/lib/permissions";

const MAX_BYTES = 1_000_000;
const PREVIEW_ROWS = 20;

/** intent "check" validates and previews the file; intent "import" saves the valid rows. */
export async function importClientsAction(_prev: ImportState, fd: FormData): Promise<ImportState> {
  const user = await requireUser();
  if (!isManager(user)) return { error: "Only an admin or the owner can import clients" };
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a CSV file first" };
  if (file.size > MAX_BYTES) return { error: "The file is too large (limit 1 MB)" };

  try {
    const [users, clients] = await Promise.all([listUsers(), listClients()]);
    const parsed = parseClientCsv(await file.text(), {
      staffByEmail: new Map(users.filter((u) => u.status === "active").map((u) => [u.email.toLowerCase(), u.id])),
      existing: new Set(clients.map((c) => clientKey(c.mobile, c.name))),
      defaultAssignee: user.id,
    });
    const summary = { total: parsed.total, valid: parsed.valid.length, duplicates: parsed.duplicates, errors: parsed.errors };

    if (fd.get("intent") !== "import") {
      const names = new Map(users.map((u) => [u.id, u.name]));
      const preview = parsed.valid.slice(0, PREVIEW_ROWS).map((c) => ({
        name: c.name,
        mobile: c.mobile,
        business: c.business ?? "",
        billingType: c.billingType === "monthly" ? ("monthly" as const) : ("one-time" as const),
        amount: c.billingType === "monthly" ? c.monthlyAmount : c.totalAmount,
        dueDate: c.dueDate,
        stage: c.status ?? "active",
        assignee: names.get(c.assignedTo ?? "") ?? "",
      }));
      return { summary: { ...summary, preview } };
    }
    if (parsed.valid.length === 0) return { error: "There are no valid new clients to import", summary };

    const created = await createClients(parsed.valid.map(({ key: _key, ...c }) => ({ ...c, createdBy: user.id })));
    await audit(user, "client.import", "client", "bulk", `${created.length} clients imported`);
    return { ok: `${created.length} clients imported`, summary: { ...summary, imported: created.length } };
  } catch (e) {
    return { error: safeMessage(e) };
  }
}
