"use server";

import { redirect } from "next/navigation";
import { hashPassword } from "@/lib/auth";
import { audit, updateUser } from "@/lib/db";
import { safeMessage, type FormState, invalid } from "@/lib/errors";
import { verifyResetToken } from "@/lib/reset-token";
import { resetPasswordSchema } from "@/lib/validation";

export async function resetWithTokenAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const parsed = resetPasswordSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return invalid(parsed.error);
  try {
    const user = await verifyResetToken(parsed.data.token);
    if (!user) return { error: "This reset link has expired or was already used. Ask your admin for a new one." };
    await updateUser(user.id, { passwordHash: await hashPassword(parsed.data.password), failedLogins: 0, lockedUntil: "" });
    await audit({ id: user.id, name: user.name }, "password.reset_via_link", "user", user.id);
  } catch (e) {
    return { error: safeMessage(e) };
  }
  redirect(`/login?notice=${encodeURIComponent("Password changed. Please sign in.")}`);
}
