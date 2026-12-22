import { createHash } from "node:crypto";

/**
 * Short fingerprint of a password hash. It changes whenever the password changes, which makes a reset link
 * single-use and ends every login session that was opened with the old password.
 */
export const passwordFingerprint = (passwordHash: string) =>
  createHash("sha256").update(passwordHash).digest("hex").slice(0, 16);
