import "server-only";
import { listAudit } from "../db";
import type { User } from "../types";
import { todayIST } from "../utils";
import { MAX_PROPOSALS, handledKeys, type AutomationDef, type AutomationInput, type Proposal } from "./automations";
import { visibleData } from "./data";

export async function automationInput(user: User): Promise<AutomationInput> {
  const [data, log] = await Promise.all([visibleData(user), listAudit()]);
  return { ...data, lastBackupAt: log.find((a) => a.action === "backup.download")?.at ?? "", today: todayIST() };
}

/** Proposals still open for one automation: already approved or dismissed ones are left out. */
export async function evaluate(def: AutomationDef, user: User, input?: AutomationInput): Promise<Proposal[]> {
  const handled = handledKeys(await listAudit());
  return def.evaluate(input ?? (await automationInput(user))).filter((p) => !handled.has(p.key)).slice(0, MAX_PROPOSALS);
}
