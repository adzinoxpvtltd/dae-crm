// Run with: npm run test:db  (uses the in-memory demo sheets, never the real Google Sheet)
import assert from "node:assert/strict";

const base = { clientName: "X", amount: 100, method: "Cash" as const, upiId: "", upiName: "", paidAt: "2026-03-01T10:00:00+05:30", reference: "", notes: "", recordedBy: "U" };

async function main() {
  process.env.MOCK_SHEETS = "1"; // demo sheets in memory; set before the data layer loads
  const { createPayment, getClient, listClients, listPayments, updateClient } = await import("../lib/db");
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

  console.log("db mock checks passed", nos.join(", "));
}

main().catch((e) => { console.error(e); process.exit(1); });
