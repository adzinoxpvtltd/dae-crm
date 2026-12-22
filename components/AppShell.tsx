"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity, BarChart3, BellRing, DatabaseBackup, Settings as SettingsIcon, CreditCard, KeyRound, LayoutDashboard, LogOut, MoreHorizontal,
  Plus, Search, UserCog, Users, X,
} from "lucide-react";
import type { Role } from "@/lib/types";
import { Logo, LogoMark } from "./Logo";
import { InstallButton } from "./InstallApp";
import { ThemeToggle } from "./ThemeToggle";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, managerOnly: false, tab: true },
  { href: "/clients", label: "Clients", icon: Users, managerOnly: false, tab: true },
  { href: "/payments", label: "Payments", icon: CreditCard, managerOnly: false, tab: true },
  { href: "/reminders", label: "Reminders", icon: BellRing, managerOnly: false, tab: true },
  { href: "/reports", label: "Reports", icon: BarChart3, managerOnly: true, tab: false },
  { href: "/team", label: "Team", icon: UserCog, managerOnly: true, tab: false },
  { href: "/activity", label: "Activity", icon: Activity, managerOnly: false, tab: false },
  { href: "/settings", label: "Settings", icon: SettingsIcon, managerOnly: true, ownerOnly: true, tab: false },
  { href: "/backup", label: "Backup", icon: DatabaseBackup, managerOnly: true, ownerOnly: true, tab: false },
  { href: "/account", label: "Account", icon: KeyRound, managerOnly: false, tab: false },
];

export function AppShell({
  name,
  role,
  logout,
  children,
}: {
  name: string;
  role: Role;
  logout: () => Promise<void>;
  children: React.ReactNode;
}) {
  const [more, setMore] = useState(false);
  const path = usePathname();
  const searchRef = useRef<HTMLInputElement>(null);
  const items = NAV.filter((n) => (!n.managerOnly || role !== "staff") && (!("ownerOnly" in n && n.ownerOnly) || role === "owner"));
  const isActive = (href: string) => path === href || path.startsWith(`${href}/`);

  // Press "/" anywhere to jump to search.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      e.preventDefault();
      searchRef.current?.focus();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const link = ({ href, label, icon: Icon }: (typeof NAV)[number], onNavigate?: () => void) => {
    const active = isActive(href);
    return (
      <Link
        key={href}
        href={href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={`group relative flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition duration-200 ${
          active
            ? "bg-gradient-to-r from-accent-500/20 via-accent-500/10 to-transparent text-strong shadow-[inset_0_0_0_1px_rgb(124_140_255/0.22)]"
            : "text-muted hover:bg-ink-700/70 hover:text-strong"
        }`}
      >
        {active && <span aria-hidden className="absolute -left-3 top-2.5 bottom-2.5 w-1 rounded-r-full bg-[image:var(--brand-grad)] [animation:glow-pulse_2.4s_ease-in-out_infinite]" />}
        <span className={`grid size-8 place-items-center rounded-lg transition ${active ? "bg-[image:var(--btn-grad)] text-white shadow-[0_6px_16px_-6px_rgb(76_99_255/0.9)]" : "bg-ink-700/60 group-hover:bg-ink-700"}`}>
          <Icon className="size-4" aria-hidden />
        </span>
        {label}
      </Link>
    );
  };

  const GROUPS = [
    { title: "Workspace", hrefs: ["/dashboard", "/clients", "/payments", "/reminders"] },
    { title: "Insights", hrefs: ["/reports", "/activity", "/team"] },
    { title: "System", hrefs: ["/settings", "/backup", "/account"] },
  ];
  const navLinks = (onNavigate?: () => void) =>
    GROUPS.map(({ title, hrefs }) => {
      const g = items.filter((n) => hrefs.includes(n.href));
      if (!g.length) return null;
      return (
        <div key={title} className="mb-5">
          <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-muted/70">{title}</p>
          <div className="space-y-1">{g.map((n) => link(n, onNavigate))}</div>
        </div>
      );
    });

  const initials = name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const userBlock = (
    <div className="p-3">
      <div className="rounded-2xl border border-line-soft bg-ink-700/40 p-3 backdrop-blur">
        <div className="mb-3 flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[image:var(--brand-grad)] text-sm font-extrabold text-white shadow-[0_8px_20px_-8px_rgb(76_99_255/0.9)]">{initials}</span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-strong">{name}</p>
            <p className="text-xs capitalize text-muted"><span className="mr-1.5 inline-block size-1.5 rounded-full bg-ok shadow-[0_0_8px_var(--ok)]" />{role}</p>
          </div>
        </div>
        <div className="mb-2"><InstallButton /></div>
        <form action={logout}>
          <button type="submit" className="btn-ghost w-full">
            <LogOut className="size-4" aria-hidden /> Log out
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      <a href="#content" className="sr-only z-[70] rounded-lg bg-accent-500 px-3 py-2 text-on-accent focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        Skip to content
      </a>

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line-soft bg-[var(--glass-strong)] backdrop-blur-2xl lg:flex print:!hidden">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-accent-500/10 to-transparent" />
        <div className="relative px-5 pb-7 pt-6"><Logo /></div>
        <nav aria-label="Main" className="relative flex-1 overflow-y-auto px-3">{navLinks()}</nav>
        {userBlock}
      </aside>

      <div className="lg:pl-64 print:!pl-0">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-line-soft bg-[var(--glass-strong)] px-4 py-3 backdrop-blur-2xl sm:px-8 print:!hidden">
          <span className="lg:hidden"><LogoMark size={34} /></span>
          <form action="/clients" method="get" role="search" className="relative max-w-md flex-1">
            <label htmlFor="global-search" className="sr-only">Search clients</label>
            <Search className="pointer-events-none absolute left-3.5 top-3 size-4 text-muted" aria-hidden />
            <input
              id="global-search"
              ref={searchRef}
              name="q"
              type="search"
              placeholder="Search clients by name or mobile"
              className="input h-10 rounded-full pl-10 pr-10"
            />
            <kbd className="pointer-events-none absolute right-3 top-2.5 hidden rounded border border-line px-1.5 text-[11px] text-muted sm:block" aria-hidden>/</kbd>
          </form>
          <div className="ml-auto flex items-center gap-2">
            <Link href="/clients/new" className="btn-primary hidden sm:inline-flex"><Plus className="size-4" aria-hidden /> Add client</Link>
            <ThemeToggle />
          </div>
        </header>

        <main id="content" className="page-enter mx-auto max-w-7xl px-4 py-6 pb-32 sm:px-8 lg:py-10 lg:pb-12">
          {children}
        </main>
      </div>

      {/* Mobile bottom tab bar */}
      <nav aria-label="Primary" className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 grid grid-cols-5 rounded-2xl border border-line-soft bg-[var(--glass-strong)] p-1 shadow-[0_20px_50px_-12px_rgb(0_0_0/0.7)] backdrop-blur-2xl lg:hidden print:!hidden">
        {NAV.filter((n) => n.tab).map(({ href, label, icon: Icon }) => {
          const active = isActive(href);
          return (
            <Link key={href} href={href} aria-current={active ? "page" : undefined}
              className={`flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold transition ${active ? "bg-accent-500/15 text-accent-400" : "text-muted"}`}>
              <Icon className="size-5" aria-hidden />{label}
            </Link>
          );
        })}
        <button type="button" onClick={() => setMore(true)} aria-label="More menu"
          className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-muted">
          <MoreHorizontal className="size-5" aria-hidden />More
        </button>
      </nav>

      {more && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-black/60" onClick={() => setMore(false)} />
          <aside className="pop-enter absolute inset-x-3 bottom-3 max-h-[88vh] overflow-y-auto rounded-3xl border border-line-soft bg-[var(--glass-strong)] pb-1 backdrop-blur-2xl">
            <div className="flex items-center justify-between px-5 pt-4">
              <Logo />
              <button type="button" aria-label="Close menu" onClick={() => setMore(false)} className="btn-ghost size-10 p-0"><X className="size-5" /></button>
            </div>
            <nav aria-label="All pages" className="p-3 pb-0">{navLinks(() => setMore(false))}</nav>
            {userBlock}
          </aside>
        </div>
      )}
    </div>
  );
}
