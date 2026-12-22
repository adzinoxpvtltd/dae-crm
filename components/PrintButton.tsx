"use client";

import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="btn-ghost print:hidden">
      <Printer className="size-4" aria-hidden /> Print / Save as PDF
    </button>
  );
}
