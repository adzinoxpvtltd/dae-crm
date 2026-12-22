"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight } from "lucide-react";

const LABELS: Record<string, string> = {
  dashboard: "Dashboard", clients: "Clients", payments: "Payments", reminders: "Reminders", reports: "Reports",
  team: "Team", activity: "Activity", settings: "Settings", backup: "Backup", account: "Account",
  intelligence: "Intelligence", automations: "Automations",
  new: "New", edit: "Edit", import: "Import", receipt: "Receipt",
};

/** Where you are, built from the URL. Record ids are shown as "Details". */
export function Breadcrumbs() {
  const parts = usePathname().split("/").filter(Boolean);
  const crumbs = parts.map((p, i) => ({ href: `/${parts.slice(0, i + 1).join("/")}`, label: LABELS[p] ?? "Details", exists: !(i === 1 && parts[0] === "payments" && !LABELS[p]) }));
  return (
    <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1.5 text-sm text-muted md:flex">
      {crumbs.map((c, i) => (
        <span key={c.href} className="inline-flex items-center gap-1.5">
          {i > 0 && <ChevronRight className="size-3.5 text-faint" aria-hidden />}
          {i === crumbs.length - 1
            ? <span aria-current="page" className="font-semibold text-strong">{c.label}</span>
            : c.exists ? <Link href={c.href} className="transition hover:text-strong">{c.label}</Link> : <span>{c.label}</span>}
        </span>
      ))}
    </nav>
  );
}
