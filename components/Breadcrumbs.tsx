"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Home } from "lucide-react";

const LABELS: Record<string, string> = {
  dashboard: "Dashboard", clients: "Clients", payments: "Payments", reminders: "Reminders", reports: "Reports",
  team: "Team", activity: "Activity", settings: "Settings", backup: "Backup", account: "Account",
  new: "New", edit: "Edit", import: "Import", receipt: "Receipt",
};

/** Trail built from the URL. Record ids (CLT-..., PAY-...) are shown as "Details". */
export function Breadcrumbs() {
  const path = usePathname();
  const parts = path.split("/").filter(Boolean);
  if (parts.length < 2) return null;
  const crumbs = parts.map((p, i) => ({
    href: `/${parts.slice(0, i + 1).join("/")}`,
    label: LABELS[p] ?? "Details",
  }));
  return (
    <nav aria-label="Breadcrumb" className="mb-4 hidden items-center gap-1.5 text-xs text-muted sm:flex print:hidden">
      <Link href="/dashboard" className="grid size-6 place-items-center rounded-md transition hover:bg-ink-700 hover:text-strong" aria-label="Dashboard"><Home className="size-3.5" aria-hidden /></Link>
      {crumbs.map((c, i) => (
        <span key={c.href} className="inline-flex items-center gap-1.5">
          <ChevronRight className="size-3.5 opacity-50" aria-hidden />
          {i === crumbs.length - 1
            ? <span aria-current="page" className="font-semibold text-strong">{c.label}</span>
            : <Link href={c.href} className="rounded-md px-1 transition hover:text-strong">{c.label}</Link>}
        </span>
      ))}
    </nav>
  );
}
