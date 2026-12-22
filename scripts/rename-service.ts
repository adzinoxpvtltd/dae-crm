/**
 * One-time clean-up of the "service" column in the Clients sheet: "Meta Ads Service(s)" -> "Meta Ads Course".
 *
 *   npm run rename:service          preview only, writes nothing
 *   npm run rename:service:apply    writes the change to the sheet
 *
 * Add --include-odd to also fill rows whose service is empty or only a number.
 * Take a backup first (Backup page, "Download backup"). Running it twice is harmless.
 */
import { listClients, updateClient } from "../lib/db";
import { DEFAULT_SERVICE } from "../lib/utils";

const apply = process.argv.includes("--apply");
const includeOdd = process.argv.includes("--include-odd");

const isOldName = (v: string) => /^meta\s*ads\s*services?$/i.test(v.trim());
const isOdd = (v: string) => /^\d*$/.test(v.trim()); // empty, or a stray number

/** Google allows about 60 reads and 60 writes a minute; each client costs a few, so go slowly. */
const PAUSE_MS = process.env.MOCK_SHEETS === "1" ? 0 : 3000;

async function main() {
  const clients = await listClients();
  const old = clients.filter((c) => isOldName(c.service));
  const odd = clients.filter((c) => isOdd(c.service));
  const targets = includeOdd ? [...old, ...odd] : old;

  console.log(`Clients in the sheet: ${clients.length}`);
  console.log(`With the old name: ${old.length}`);
  console.log(`With an empty or number-only service: ${odd.length}${odd.length && !includeOdd ? " (not changed; add --include-odd to fill these)" : ""}`);
  for (const c of odd) console.log(`  odd: ${c.id}  ${c.name}  service="${c.service}"`);

  if (!targets.length) return console.log("Nothing to change.");
  console.log(`\n${apply ? "Changing" : "Would change"} ${targets.length} client(s):`);

  let done = 0;
  for (const c of targets) {
    console.log(`  ${c.id}  ${c.name}: "${c.service}" -> "${DEFAULT_SERVICE}"`);
    if (!apply) continue;
    try {
      await updateClient(c.id, { service: DEFAULT_SERVICE });
    } catch (e) {
      console.error(`\nStopped after ${done} of ${targets.length}. Wait a minute and run it again; finished rows are skipped.`);
      throw e;
    }
    done += 1;
    if (PAUSE_MS && done < targets.length) await new Promise((r) => setTimeout(r, PAUSE_MS));
  }
  console.log(apply ? `\nDone. ${done} client(s) updated.` : "\nPreview only, nothing was written. To write it: npm run rename:service:apply");
}

main().catch((e) => {
  console.error("Failed:", e instanceof Error ? e.message : e);
  process.exit(1);
});
