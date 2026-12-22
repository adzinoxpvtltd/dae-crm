"use server";

import { redirect } from "next/navigation";
import { destroySession, getCurrentUser, login } from "@/lib/auth";
import { audit } from "@/lib/db";
import { safeMessage, type FormState } from "@/lib/errors";
import { loginSchema } from "@/lib/validation";

export async function loginAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Enter a valid email and password" };
  try {
    const res = await login(parsed.data.email, parsed.data.password);
    if (!res.ok) return { error: res.error };
  } catch (e) {
    return { error: safeMessage(e) };
  }
  redirect("/dashboard");
}

export async function logoutAction(): Promise<void> {
  const user = await getCurrentUser();
  if (user) await audit(user, "logout", "user", user.id);
  await destroySession();
  redirect("/login");
}
