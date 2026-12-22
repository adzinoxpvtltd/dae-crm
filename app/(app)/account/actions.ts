"use server";

import { hashPassword, renewSession, requireUser, verifyPassword } from "@/lib/auth";
import { audit, updateUser } from "@/lib/db";
import { safeMessage, type FormState, invalid } from "@/lib/errors";
import { tooManyAttempts } from "@/lib/rate-limit";
import { changePasswordSchema, firstError } from "@/lib/validation";

export async function changePasswordAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = changePasswordSchema.safeParse({ current: fd.get("current"), next: fd.get("next") });
  if (!parsed.success) return invalid(parsed.error);
  try {
    // A borrowed, signed-in browser must not be able to guess the current password without limit.
    if (await tooManyAttempts(`pwd:${user.id}`, 8, 900)) return { error: "Too many attempts. Try again later." };
    if (!(await verifyPassword(user.id, parsed.data.current))) return { error: "Current password is incorrect" };
    const passwordHash = await hashPassword(parsed.data.next);
    await updateUser(user.id, { passwordHash });
    // Every other login of this account ends now; this one continues with the new password.
    await renewSession(user.id, passwordHash);
    await audit(user, "user.password_change", "user", user.id);
    return { ok: "Password changed" };
  } catch (e) {
    return { error: safeMessage(e) };
  }
}
