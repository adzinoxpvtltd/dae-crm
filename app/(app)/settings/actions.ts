"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { audit, saveSettings } from "@/lib/db";
import { safeMessage, type FormState, invalid } from "@/lib/errors";
import { parseLines, parseTimeline, timelineToText } from "@/lib/settings-core";
import { settingsSchema } from "@/lib/validation";

export async function saveSettingsAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  if (user.role !== "owner") return { error: "Only the owner can change settings" };
  const parsed = settingsSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return invalid(parsed.error);
  const d = parsed.data;
  try {
    await saveSettings(
      {
        businessName: d.businessName,
        businessPhone: d.businessPhone,
        businessUpiId: d.businessUpiId,
        businessGstin: d.businessGstin,
        gstRate: d.gstRate ? String(d.gstRate) : "",
        invoicePrefix: d.invoicePrefix,
        refundPolicy: d.refundPolicy,
        timeline: timelineToText(parseTimeline(d.timeline)),
        afterPayment: parseLines(d.afterPayment).join("\n"),
        terms: parseLines(d.terms).join("\n"),
      },
      user.id,
    );
    await audit(user, "settings.update", "settings", "business");
  } catch (e) {
    return { error: safeMessage(e) };
  }
  refresh();
  return { ok: "Settings saved. New invoices and receipts use them." };
}

/** Clears the saved wording so the built-in defaults are used again. */
export async function resetTermsAction(): Promise<void> {
  const user = await requireUser();
  if (user.role !== "owner") redirect("/dashboard");
  await saveSettings({ refundPolicy: "", timeline: "", afterPayment: "", terms: "" }, user.id);
  await audit(user, "settings.reset_terms", "settings", "terms");
  redirect(`/settings?notice=${encodeURIComponent("Terms reset to the default wording")}`);
}
