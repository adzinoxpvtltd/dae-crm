"use client";

import { createContext, startTransition, useActionState, useContext, useEffect, useRef, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import type { FormState } from "@/lib/errors";
import { useToast } from "./Toast";

const ErrorsCtx = createContext<Record<string, string>>({});

/** Message under a field. Also marks the input invalid for assistive technology. */
export function FieldError({ name }: { name: string }) {
  const message = useContext(ErrorsCtx)[name];
  useEffect(() => {
    const el = document.getElementById(name);
    if (!el) return;
    if (message) {
      el.setAttribute("aria-invalid", "true");
      el.setAttribute("aria-describedby", `${name}-error`);
    } else {
      el.removeAttribute("aria-invalid");
      el.removeAttribute("aria-describedby");
    }
  }, [message, name]);
  if (!message) return null;
  return (
    <p id={`${name}-error`} role="alert" className="field-error mt-1 text-xs font-medium text-bad">
      {message}
    </p>
  );
}

/** Form wrapper: pending spinner, field errors, summary error, success toast. */
export function ActionForm({
  action,
  submitLabel,
  children,
  className = "space-y-4",
  secondary,
  keepValues = false,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  submitLabel: string;
  children: React.ReactNode;
  className?: string;
  secondary?: React.ReactNode;
  /** For forms that edit something saved: keep what was typed after a save instead of clearing the form. */
  keepValues?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const { toast } = useToast();
  const formRef = useRef<HTMLFormElement>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (state.ok) {
      toast(state.ok, "success");
      setSaved(true);
      const t = setTimeout(() => setSaved(false), 2200);
      if (!keepValues) formRef.current?.reset();
      return () => clearTimeout(t);
    }
    setSaved(false);
  }, [state, toast, keepValues]);

  const hasFieldErrors = !!state.fieldErrors && Object.keys(state.fieldErrors).length > 0;

  // On a long form the problem may be off screen: go to the first field that needs fixing.
  useEffect(() => {
    if (hasFieldErrors) formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [state, hasFieldErrors]);

  return (
    <ErrorsCtx.Provider value={state.fieldErrors ?? {}}>
      {/* Submitting through a transition (instead of <form action>) keeps what the user typed when validation fails. */}
      {/* method="post": if the form is sent before the page has loaded, nothing (not even a password) ends up in the URL. */}
      <form
        ref={formRef}
        method="post"
        className={className}
        onSubmit={(e) => {
          e.preventDefault();
          if (pending) return; // keeps the button focusable (aria-disabled) while blocking a double submit
          const data = new FormData(e.currentTarget);
          startTransition(() => formAction(data));
        }}
      >
        {children}
        {state.error && !hasFieldErrors && (
          <p role="alert" className="rounded-xl border border-bad/40 bg-bad/10 px-3.5 py-2.5 text-sm text-bad">
            {state.error}
          </p>
        )}
        {state.error && hasFieldErrors && (
          <p role="alert" className="rounded-xl border border-bad/40 bg-bad/10 px-3.5 py-2.5 text-sm text-bad">
            Please fix the highlighted fields.
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" aria-disabled={pending} className={`btn-primary ${saved ? "btn-success" : ""} ${pending ? "pointer-events-none opacity-60" : ""}`}>
            {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
            {saved && !pending && <Check className="size-4" aria-hidden />}
            {pending ? "Saving..." : saved ? "Saved" : submitLabel}
          </button>
          {secondary}
        </div>
      </form>
    </ErrorsCtx.Provider>
  );
}
