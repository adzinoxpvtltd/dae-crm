"use client";

import { useState } from "react";
import { Field } from "./ui";
import { formatINR } from "@/lib/utils";
import { PAYMENT_METHODS } from "@/lib/validation";

export interface PayOption {
  id: string;
  label: string;
  /** What is normally expected now: the pending balance, or the next instalment. */
  due: number;
  /** The most that can be recorded (dues plus one month in advance). */
  max: number;
  pending: boolean;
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
    </>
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
