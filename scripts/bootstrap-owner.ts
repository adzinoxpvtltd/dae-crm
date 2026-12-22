import bcrypt from "bcryptjs";
import { audit, createUser, listUserRecords } from "../lib/db";
import { passwordSchema } from "../lib/validation";

/**
 * One-time owner creation. Needs OWNER_NAME, OWNER_EMAIL and OWNER_PASSWORD in the environment.
 * Refuses to run if an owner already exists. There is no public registration page.
 */
async function main() {
  const name = process.env.OWNER_NAME?.trim();
  const email = process.env.OWNER_EMAIL?.trim().toLowerCase();
  const password = process.env.OWNER_PASSWORD;

  if (!name || !email || !password) {
    console.error("Set OWNER_NAME, OWNER_EMAIL and OWNER_PASSWORD, then run again.");
    process.exit(1);
  }
  const pw = passwordSchema.safeParse(password);
  if (!pw.success) {
    console.error(pw.error.issues[0]?.message);
    process.exit(1);
  }
  if ((await listUserRecords()).some((u) => u.role === "owner")) {
    console.error("An owner account already exists. Nothing was changed.");
    process.exit(1);
  }

  const rec = await createUser({ name, email, role: "owner", passwordHash: await bcrypt.hash(pw.data, 12) });
  await audit({ id: rec.id, name: rec.name }, "owner.bootstrap", "user", rec.id);
  console.log(`Owner account created for ${email}. You can now sign in.`);
}

main().catch((e) => {
  console.error("Bootstrap failed:", e instanceof Error ? e.message : e);
  process.exit(1);
});
