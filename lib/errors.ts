import type { ZodError } from "zod";

/** An error whose message is safe to show to the user. Anything else is hidden behind a generic message. */
export class UserError extends Error {}

export function safeMessage(e: unknown): string {
  if (e instanceof UserError) return e.message;
  console.error("action failed:", e instanceof Error ? e.message : "unknown error");
  return "Something went wrong. Please try again.";
}

export interface FormState {
  error?: string;
  ok?: string;
  /** Message per input id, shown under the matching field. */
  fieldErrors?: Record<string, string>;
}

/** Same as invalid(), but every field id gets a prefix (for a section of a bigger form). */
export function invalidWithPrefix(err: ZodError, prefix: string): FormState {
  const fieldErrors: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = String(issue.path[0] ?? "");
    if (key && !fieldErrors[`${prefix}${key}`]) fieldErrors[`${prefix}${key}`] = issue.message;
  }
  return { error: err.issues[0]?.message ?? "Invalid input", fieldErrors };
}

/** Turns a Zod error into a form state with a summary and per-field messages. */
export function invalid(err: ZodError): FormState {
  const fieldErrors: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = String(issue.path[0] ?? "");
    if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return { error: err.issues[0]?.message ?? "Invalid input", fieldErrors };
}

export interface LinkState {
  error?: string;
  link?: string;
}
