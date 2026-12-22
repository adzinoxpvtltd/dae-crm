"use server";

import { audit, listUserRecords } from "@/lib/db";
import { clientIp, tooManyAttempts } from "@/lib/rate-limit";
import { safeMessage, type FormState } from "@/lib/errors";
import { forgotSchema } from "@/lib/validation";

const SAME_ANSWER = "If this email belongs to an account, your admin has been notified and will send you a reset link.";

/** Records a reset request for the admin to see. The answer is the same whether or not the email exists. */
export async function requestPasswordResetAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const parsed = forgotSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Enter a valid email address" };
  try {
    if (await tooManyAttempts(`forgot:ip:${await clientIp()}`, 5, 15 * 60)) {
      return { error: "Too many requests. Try again in a few minutes." };
    }
    const user = (await listUserRecords()).find((u) => u.email === parsed.data.email && u.status === "active");
    // At most one logged request per person per 15 minutes, so the activity log and Sheets quota cannot be flooded.
    if (user && user.role !== "owner" && !(await tooManyAttempts(`forgot:user:${user.id}`, 1, 15 * 60))) {
      await audit({ id: user.id, name: user.name }, "password.reset_requested", "user", user.id);
    }
    return { ok: SAME_ANSWER };
  } catch (e) {
    return { error: safeMessage(e) };
  }
}
