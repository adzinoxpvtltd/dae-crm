// Run with: npm run test:db  (uses the in-memory demo sheets, never the real Google Sheet)
import assert from "node:assert/strict";

const base = { clientName: "X", amount: 100, method: "Cash" as const, upiId: "", upiName: "", paidAt: "2026-03-01T10:00:00+05:30", reference: "", notes: "", recordedBy: "U" };

async function main() {
  process.env.MOCK_SHEETS = "1"; // demo sheets in memory; set before the data layer loads
  const { createPayment, deleteClientForever, voidPayment, getClient, listClients, listPayments, updateClient } = await import("../lib/db");
  const c = (await listClients())[0];

  // Double submit with the same key at the same moment: one payment, one duplicate flag.
  const [a, b] = await Promise.all([
    createPayment({ ...base, clientId: c.id, idempotencyKey: "same" }),
    createPayment({ ...base, clientId: c.id, idempotencyKey: "same" }),
  ]);
  assert.equal(a.payment.id, b.payment.id);
  assert.deepEqual([a.duplicate, b.duplicate].sort(), [false, true]);

  // Parallel payments get distinct invoice numbers.
  const rs = await Promise.all([1, 2, 3].map((i) => createPayment({ ...base, clientId: c.id, idempotencyKey: `k${i}` })));
  const nos = rs.map((r) => r.payment.invoiceNo);
  assert.equal(new Set(nos).size, 3, nos.join());

  // The guard can refuse a payment, and nothing is saved.
  const count = (await listPayments()).length;
  await assert.rejects(createPayment({ ...base, clientId: c.id, idempotencyKey: "big" }, () => "too much"), /too much/);
  assert.equal((await listPayments()).length, count);

  // An update writes only the changed cell.
  const before = await getClient(c.id);
  await updateClient(c.id, { notes: "hello" });
  const after = await getClient(c.id);
  assert.equal(after!.notes, "hello");
  assert.equal(after!.name, before!.name);
  assert.equal(after!.monthlyAmount, before!.monthlyAmount);

  // Cells typed by hand into the sheet: DD-MM-YYYY is not year 12, and "15,000" is not zero.
  await updateClient(c.id, { dueDate: "12-05-2026", totalAmount: "₹15,000" as unknown as number });
  const typed = await getClient(c.id);
  assert.equal(typed!.dueDate, "2026-05-12");
  assert.equal(typed!.totalAmount, 15000);
  await updateClient(c.id, { dueDate: "05/13/2026" });
  assert.equal((await getClient(c.id))!.dueDate, "", "an impossible date never bills");

  // The holder of the latest invoice number cannot be deleted, so the number is never issued twice.
  for (const p of (await listPayments()).filter((x) => x.clientId === c.id)) await voidPayment(p.id, "test", "U");
  await assert.rejects(deleteClientForever(c.id), /latest invoice number/);
  assert.ok(await getClient(c.id));

  console.log("db mock checks passed", nos.join(", "));
}

main().catch((e) => { console.error(e); process.exit(1); });
