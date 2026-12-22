"use client";

import { useEffect, useRef, useState } from "react";
import { Field } from "./ui";
import { formatDateTime, formatINR } from "@/lib/utils";
import { PAYMENT_METHODS } from "@/lib/validation";

export interface PayOption {
  id: string;
  label: string;
  /** What is normally expected now: the pending balance, or the next instalment. */
  due: number;
  /** The most that can be recorded (dues plus one month in advance). */
  max: number;
  pending: boolean;
  name: string;
  /** Figures from lib/finance, shown as context only. */
  received: number;
  outstanding: number;
  nextDue: string;
}

/** Client picker and amount. The amount is never filled in by itself (part payments are common): one tap fills it. */
export function ClientAmountFields({ options, selected }: { options: PayOption[]; selected: string }) {
  const [clientId, setClientId] = useState(selected);
  const [amount, setAmount] = useState("");
  const current = options.find((o) => o.id === clientId);

  return (
    <>
      <Field label="Client *" htmlFor="clientId">
        <select id="clientId" name="clientId" required value={clientId} onChange={(e) => { setClientId(e.target.value); setAmount(""); }} className="input">
          <option value="" disabled>Select client</option>
          {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      </Field>
      <Field label="Amount received (INR) *" htmlFor="amount" hint={current ? `At most ${formatINR(current.max)} can be recorded now` : undefined}>
        <input id="amount" name="amount" type="number" inputMode="decimal" min="0.01" step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} className="input" />
        {current && current.due > 0 && (
          <button type="button" onClick={() => setAmount(String(current.due))} className="btn-ghost mt-2 w-full sm:w-auto">
            {current.pending ? "Full pending" : "Next instalment"}: {formatINR(current.due)}
          </button>
        )}
      </Field>
      {current && (
        <dl className="grid grid-cols-3 gap-3 rounded-xl border border-line-soft bg-ink-900 p-3.5 sm:col-span-2" aria-label="Client balance now">
          {[
            ["Received so far", formatINR(current.received)],
            ["Pending now", formatINR(current.outstanding)],
            ["Next due", current.nextDue || "-"],
          ].map(([k, v]) => (
            <div key={k} className="min-w-0">
              <dt className="text-xs text-muted">{k}</dt>
              <dd className="figure mt-1 break-words text-sm">{v}</dd>
            </div>
          ))}
        </dl>
      )}
    </>
  );
}

/** What is about to be saved, read from the form itself. Nothing is recorded until the server accepts it. */
export function PaymentSummary({ options }: { options: PayOption[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [v, setV] = useState({ clientId: "", amount: "", method: "", upiName: "", paidAt: "" });

  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    let frame = 0;
    const read = () => {
      const data = new FormData(form);
      const get = (k: string) => String(data.get(k) ?? "");
      setV({ clientId: get("clientId"), amount: get("amount"), method: get("method"), upiName: get("upiName"), paidAt: get("paidAt") });
    };
    // Read on the next frame: the quick-fill button changes the amount without an input event.
    const later = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(read); };
    const events = ["input", "change", "click", "reset"];
    events.forEach((e) => form.addEventListener(e, later));
    later();
    return () => {
      cancelAnimationFrame(frame);
      events.forEach((e) => form.removeEventListener(e, later));
    };
  }, []);

  const amount = Number(v.amount);
  const rows = [
    ["Client", options.find((o) => o.id === v.clientId)?.name ?? "Not selected"],
    ["Amount", amount > 0 ? formatINR(amount) : "Not entered"],
    ["Method", v.method === "UPI" && v.upiName ? `UPI · ${v.upiName}` : v.method || "-"],
    ["Date (IST)", v.paidAt ? formatDateTime(`${v.paidAt}:00+05:30`) : "Not set"],
  ];

  return (
    <div ref={ref} className="card p-5 sm:p-6">
      <p className="eyebrow">About to be recorded</p>
      <dl className="mt-3 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {rows.map(([k, val]) => (
          <div key={k} className="min-w-0">
            <dt className="text-xs text-muted">{k}</dt>
            <dd className="figure mt-1 break-words text-base">{val}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Method, with the UPI boxes shown only for UPI. They stay in the form (hidden) so switching back keeps what was typed. */
export function MethodFields({ method: initial = "UPI", upiName = "", upiId = "" }: { method?: string; upiName?: string; upiId?: string }) {
  const [method, setMethod] = useState(initial);
  return (
    <>
      <Field label="Payment method *" htmlFor="method">
        <select id="method" name="method" required value={method} onChange={(e) => setMethod(e.target.value)} className="input">
          {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
      </Field>
      <div hidden={method !== "UPI"}>
        <Field label="UPI payer name *" htmlFor="upiName" hint="The name shown in the UPI app or bank message">
          <input id="upiName" name="upiName" maxLength={120} defaultValue={upiName} className="input" />
        </Field>
      </div>
      <div hidden={method !== "UPI"}>
        <Field label="UPI ID (optional)" htmlFor="upiId" hint="Example: name@bank">
          <input id="upiId" name="upiId" maxLength={80} autoCapitalize="none" defaultValue={upiId} className="input" />
        </Field>
      </div>
    </>
  );
}
