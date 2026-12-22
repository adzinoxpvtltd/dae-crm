"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { hashPassword, requireUser } from "@/lib/auth";
import { audit, createUser, listUserRecords, toUser, updateUser } from "@/lib/db";
import { UserError, safeMessage, type FormState, type LinkState, invalid } from "@/lib/errors";
import { createResetToken } from "@/lib/reset-token";
import { canManageUser, isManager, manageableRoles } from "@/lib/permissions";
import { firstError, passwordSchema, userCreateSchema, userEditSchema } from "@/lib/validation";

export async function createUserAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireUser();
  if (!isManager(actor)) return { error: "Not allowed" };
  const parsed = userCreateSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return invalid(parsed.error);
  try {
    // The role comes from the form but is checked against what this actor may grant.
    if (!manageableRoles(actor).includes(parsed.data.role)) throw new UserError("You cannot create this role");
    const rec = await createUser({
      name: parsed.data.name,
      email: parsed.data.email,
      role: parsed.data.role,
      passwordHash: await hashPassword(parsed.data.password),
    });
    await audit(actor, "user.create", "user", rec.id, `${rec.email} (${rec.role})`);
  } catch (e) {
    return { error: safeMessage(e) };
  }
  redirect(`/team?notice=${encodeURIComponent("Team member added")}`);
}

async function loadTarget(actorId: string, id: string) {
  const rec = (await listUserRecords()).find((u) => u.id === id);
  if (!rec) throw new UserError("User not found");
  return toUser(rec);
}

export async function updateUserAction(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireUser();
  const parsed = userEditSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return invalid(parsed.error);
  try {
    const target = await loadTarget(actor.id, id);
    if (!canManageUser(actor, target)) throw new UserError("You cannot modify this account");
    if (!manageableRoles(actor).includes(parsed.data.role)) throw new UserError("You cannot assign this role");
    const taken = (await listUserRecords()).some((u) => u.id !== id && u.email === parsed.data.email);
    if (taken) throw new UserError("Another account already uses this email");
    await updateUser(id, parsed.data);
    await audit(actor, "user.update", "user", id, `${parsed.data.email} ${parsed.data.role}/${parsed.data.status}`);
  } catch (e) {
    return { error: safeMessage(e) };
  }
  redirect(`/team?notice=${encodeURIComponent("Account updated")}`);
}

export async function resetPasswordAction(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireUser();
  const pw = passwordSchema.safeParse(String(fd.get("password") ?? ""));
  if (!pw.success) return invalid(pw.error);
  try {
    const target = await loadTarget(actor.id, id);
    if (!canManageUser(actor, target)) throw new UserError("You cannot modify this account");
    await updateUser(id, { passwordHash: await hashPassword(pw.data), failedLogins: 0, lockedUntil: "" });
    await audit(actor, "user.password_reset", "user", id);
    return { ok: "Password reset. Share the new password securely." };
  } catch (e) {
    return { error: safeMessage(e) };
  }
}

/** Creates a one-hour, single-use password reset link for a team member. */
export async function createResetLinkAction(userId: string, _prev: LinkState, _fd: FormData): Promise<LinkState> {
  const actor = await requireUser();
  try {
    const target = (await listUserRecords()).find((u) => u.id === userId);
    if (!target) throw new UserError("User not found");
    if (!canManageUser(actor, toUser(target))) throw new UserError("You cannot reset this account");
    if (target.status !== "active") throw new UserError("This account is inactive");
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
    const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
    const link = `${proto}://${host}/reset-password?token=${encodeURIComponent(await createResetToken(target))}`;
    await audit(actor, "user.reset_link_created", "user", userId);
    return { link };
  } catch (e) {
    return { error: safeMessage(e) };
  }
}
