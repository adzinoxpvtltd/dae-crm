import type { Client, Role, User } from "./types";

/** Server-side authorization rules. Every action and page re-checks these. */

export const isManager = (u: Pick<User, "role">) => u.role === "owner" || u.role === "admin";

export function canViewClient(u: Pick<User, "id" | "role">, c: Pick<Client, "assignedTo" | "createdBy">): boolean {
  return isManager(u) || c.assignedTo === u.id || c.createdBy === u.id;
}

/** Which roles `actor` may create or edit. The owner account is never editable by others. */
export function manageableRoles(actor: Pick<User, "role">): Role[] {
  if (actor.role === "owner") return ["admin", "staff"];
  if (actor.role === "admin") return ["staff"];
  return [];
}

export function canManageUser(actor: Pick<User, "id" | "role">, target: Pick<User, "id" | "role">): boolean {
  if (target.role === "owner") return false;
  if (actor.id === target.id) return false; // no self role/status changes
  return manageableRoles(actor).includes(target.role);
}

/** Owner may approve their own requests; everyone else may not. */
export function canApproveReminder(actor: Pick<User, "id" | "role">, requestedBy: string): boolean {
  if (!isManager(actor)) return false;
  return actor.role === "owner" || actor.id !== requestedBy;
}
