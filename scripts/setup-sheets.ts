import { backfillInvoiceNumbers } from "../lib/db";
import { ensureTabs } from "../lib/sheets";

async function main() {
  const { created } = await ensureTabs();
  console.log(created.length ? `Created tabs: ${created.join(", ")}` : "All tabs already exist.");
  console.log("Header rows written.");
  const filled = await backfillInvoiceNumbers();
  console.log(filled ? `Stored an invoice number on ${filled} existing payment(s).` : "All payments already have an invoice number.");
  console.log("Your Google Sheet is ready.");
}

main().catch((e) => {
  console.error("Setup failed:", e instanceof Error ? e.message : e);
  process.exit(1);
});
