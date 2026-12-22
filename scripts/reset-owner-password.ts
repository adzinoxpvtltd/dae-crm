import bcrypt from "bcryptjs";
import { audit, listUserRecords, updateUser } from "../lib/db";
import { passwordSchema } from "../lib/validation";

/**
 * Resets the OWNER password from your own computer (the owner has no admin above them).
 * Needs OWNER_EMAIL and OWNER_PASSWORD (the new password) in the environment.
 */
async function main() {
  const email = process.env.OWNER_EMAIL?.trim().toLowerCase();
  const password = process.env.OWNER_PASSWORD;
  if (!email || !password) {
    console.error("Set OWNER_EMAIL and OWNER_PASSWORD (the new password), then run again.");
    process.exit(1);
  }
  const pw = passwordSchema.safeParse(password);
  if (!pw.success) {
    console.error(pw.error.issues[0]?.message);
    process.exit(1);
  }
  const owner = (await listUserRecords()).find((u) => u.role === "owner" && u.email === email);
  if (!owner) {
    console.error("No owner account found with that email. Nothing was changed.");
    process.exit(1);
  }
  await updateUser(owner.id, { passwordHash: await bcrypt.hash(pw.data, 12), failedLogins: 0, lockedUntil: "" });
  await audit({ id: owner.id, name: owner.name }, "owner.password_reset_cli", "user", owner.id);
  console.log(`Password reset for ${email}. You can sign in now.`);
}

main().catch((e) => {
  console.error("Reset failed:", e instanceof Error ? e.message : e);
  process.exit(1);
});
