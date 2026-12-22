import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { audit, listUserRecords, listUserRecordsFresh, toUser, updateUser } from "./db";
import { passwordFingerprint } from "./fingerprint";
import { clientIp, tooManyAttempts } from "./rate-limit";
import { isManager } from "./permissions";
import { getCachedUser, setCachedUser } from "./user-cache";
import { secret } from "./secret";
import type { User } from "./types";

const COOKIE = "dae_session";
const SESSION_HOURS = 8;
const MAX_FAILS = 5;
const LOCK_MINUTES = 15;

// Hash used to keep login timing similar when the email does not exist.
const DUMMY_HASH = "$2b$12$4eTL/At9PxOKyw3J2VXahO3K8UGd/7sE12WBonYpTUKHbehdAMIdK";


export const hashPassword = (plain: string) => bcrypt.hash(plain, 12);

/**
 * The session carries a fingerprint of the password it was opened with (claim `ph`). When the password is
 * changed or reset, the fingerprint no longer matches and every older session stops working.
 */
async function createSession(userId: string, passwordHash: string): Promise<void> {
  const token = await new SignJWT({ ph: passwordFingerprint(passwordHash) })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_HOURS}h`)
    .sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_HOURS * 3600,
  });
}

/** Signs the user in again with the new password hash (after they changed their own password). */
export async function renewSession(userId: string, passwordHash: string): Promise<void> {
  await createSession(userId, passwordHash);
}

export async function destroySession(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

/**
 * The signed cookie only carries the user id. Role and active status are read
 * fresh from the database on every request, so a deactivated account or a
 * changed role takes effect immediately and a role is never trusted from the client.
 */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    if (!payload.sub || payload.aud) return null; // password reset links carry an audience and are not sessions
    const hit = getCachedUser(payload.sub);
    if (hit) return hit.ph === payload.ph ? hit.user : null;
    const rec = (await listUserRecords()).find((u) => u.id === payload.sub);
    if (!rec || rec.status !== "active") return null;
    const ph = passwordFingerprint(rec.passwordHash);
    const user = toUser(rec);
    setCachedUser(payload.sub, user, ph);
    return ph === payload.ph ? user : null; // an old session (before the password changed) is rejected
  } catch {
    return null;
  }
});

export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** For pages only managers (owner/admin) may see. */
export async function requireManager(): Promise<User> {
  const user = await requireUser();
  if (!isManager(user)) redirect("/dashboard");
  return user;
}

export type LoginResult = { ok: true } | { ok: false; error: string };

const WINDOW_SEC = LOCK_MINUTES * 60;

export async function login(email: string, password: string): Promise<LoginResult> {
  const GENERIC = "Invalid email or password";
  const TOO_MANY = "Too many attempts. Try again later.";
  // Bursts are stopped before any password work. IP and email are counted separately.
  const ip = await clientIp();
  if (await tooManyAttempts(`login:ip:${ip}`, 20, WINDOW_SEC)) return { ok: false, error: TOO_MANY };
  if (await tooManyAttempts(`login:email:${email.toLowerCase()}`, 10, WINDOW_SEC)) return { ok: false, error: TOO_MANY };

  // Fresh read: the failed-attempt counter is read, increased and written back, so it must not be a cached copy.
  const rec = (await listUserRecordsFresh()).find((u) => u.email.toLowerCase() === email.toLowerCase());
  if (!rec) {
    await bcrypt.compare(password, DUMMY_HASH);
    return { ok: false, error: GENERIC };
  }
  if (rec.lockedUntil && Date.parse(rec.lockedUntil) > Date.now()) {
    return { ok: false, error: "Too many failed attempts. Try again in a few minutes." };
  }

  const valid = await bcrypt.compare(password, rec.passwordHash);
  if (!valid || rec.status !== "active") {
    const fails = rec.failedLogins + 1;
    const lock = fails >= MAX_FAILS;
    await updateUser(rec.id, {
      failedLogins: lock ? 0 : fails,
      lockedUntil: lock ? new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString() : "",
    });
    await audit({ id: rec.id, name: rec.name }, lock ? "login.locked" : "login.failed", "user", rec.id);
    return { ok: false, error: GENERIC };
  }

  if (rec.failedLogins || rec.lockedUntil) await updateUser(rec.id, { failedLogins: 0, lockedUntil: "" });
  await createSession(rec.id, rec.passwordHash);
  await audit({ id: rec.id, name: rec.name }, "login", "user", rec.id);
  return { ok: true };
}

export async function verifyPassword(userId: string, plain: string): Promise<boolean> {
  const rec = (await listUserRecords()).find((u) => u.id === userId);
  return !!rec && bcrypt.compare(plain, rec.passwordHash);
}
