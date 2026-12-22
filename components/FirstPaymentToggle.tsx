"use client";

import { useState } from "react";
import { IndianRupee } from "lucide-react";

/**
 * Checkbox that reveals the "record a payment now" fields on the Add client page.
 * The fields are not `required` in HTML (they may be hidden); the server checks them when the box is ticked.
 */
export function FirstPaymentToggle({ children }: { children: React.ReactNode }) {
  const [on, setOn] = useState(false);
  return (
    <section className="card p-5 sm:p-7" aria-labelledby="first-payment">
      <label htmlFor="pay_enabled" className="flex min-h-11 cursor-pointer flex-wrap items-center gap-x-3 gap-y-1">
        <input
          id="pay_enabled"
          name="pay_enabled"
          type="checkbox"
          value="1"
          checked={on}
          onChange={(e) => setOn(e.target.checked)}
          className="size-4 accent-[var(--accent-500)]"
        />
        <span id="first-payment" className="flex items-center gap-2 font-semibold text-strong">
          <IndianRupee className="size-4 text-accent-400" aria-hidden /> Record a payment now
        </span>
        <span className="text-xs text-muted">(optional, if the client has already paid)</span>
      </label>
      <div hidden={!on} className="mt-4 border-t border-line-soft pt-5">{children}</div>
    </section>
  );
}
