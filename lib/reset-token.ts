import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { passwordFingerprint as fingerprint } from "./fingerprint";
import { secret } from "./secret";
import { listUserRecords } from "./db";
import type { UserRecord } from "./types";

const AUDIENCE = "password-reset";
export const RESET_MINUTES = 60;

export async function createResetToken(user: Pick<UserRecord, "id" | "passwordHash">): Promise<string> {
  return new SignJWT({ ph: fingerprint(user.passwordHash) })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${RESET_MINUTES}m`)
    .sign(secret());
}

/** Returns the user when the link is valid, not expired and not already used. */
export async function verifyResetToken(token: string): Promise<UserRecord | null> {
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"], audience: AUDIENCE });
    const user = (await listUserRecords()).find((u) => u.id === payload.sub);
    if (!user || user.status !== "active" || user.role === "owner") return null;
    return payload.ph === fingerprint(user.passwordHash) ? user : null;
  } catch {
    return null;
  }
}
