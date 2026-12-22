"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity, BarChart3, BellRing, ChevronsLeft, DatabaseBackup, Settings as SettingsIcon, CreditCard, KeyRound, LayoutDashboard, LogOut, MoreHorizontal,
  Plus, UserCog, Users, Wallet, X,
} from "lucide-react";
import type { Role } from "@/lib/types";
import { Breadcrumbs } from "./Breadcrumbs";
import { CommandSearch, type SearchRoute } from "./CommandSearch";
import { Menu } from "./Menu";
import { Logo, LogoMark } from "./Logo";
import { InstallButton } from "./InstallApp";
import { NotificationBell } from "./NotificationBell";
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

const GROUPS = [
  { title: "Workspace", hrefs: ["/dashboard", "/clients", "/payments", "/reminders"] },
  { title: "Insights", hrefs: ["/reports", "/activity", "/team"] },
  { title: "System", hrefs: ["/settings", "/backup", "/account"] },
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
  const [collapsed, setCollapsed] = useState(false);
  const moreBtn = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLElement>(null);
  const path = usePathname();
  const navRef = useRef<HTMLElement>(null);
  const [pill, setPill] = useState<{ top: number; height: number } | null>(null);
  const items = NAV.filter((n) => (!n.managerOnly || role !== "staff") && (!("ownerOnly" in n && n.ownerOnly) || role === "owner"));
  const isActive = (href: string) => path === href || path.startsWith(`${href}/`);

  // The collapsed state lives on <html data-sidebar>, set before paint by a script in the root layout.
  useEffect(() => { setCollapsed(document.documentElement.dataset.sidebar === "collapsed"); }, []);
  const toggleSidebar = () => {
    const next = !collapsed;
    setCollapsed(next);
    if (next) document.documentElement.dataset.sidebar = "collapsed";
    else delete document.documentElement.dataset.sidebar;
    try { localStorage.setItem("dae-sidebar", next ? "collapsed" : "open"); } catch { /* the choice just lasts for this visit */ }
  };

  // One highlight that glides to the active item.
  const place = useCallback(() => {
    const el = navRef.current?.querySelector<HTMLElement>("[data-nav-active]");
    setPill(el ? { top: el.offsetTop, height: el.offsetHeight } : null);
  }, []);
  useLayoutEffect(() => { place(); }, [place, path, collapsed, role]);
  useEffect(() => {
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [place]);

  // Mobile menu behaves like a real modal: focus moves in, Tab stays inside, Escape closes, focus returns to "More".
  useEffect(() => {
    if (!more) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusables = () => Array.from(sheet.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])') ?? []);
    focusables()[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setMore(false); return; }
      if (e.key !== "Tab") return;
      const f = focusables();
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    const trigger = moreBtn.current;
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; trigger?.focus(); };
  }, [more]);

  const link = ({ href, label, icon: Icon }: (typeof NAV)[number], onNavigate?: () => void, glide = false) => {
    const active = isActive(href);
    return (
      <Link
        key={href}
        href={href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        data-nav-active={active && glide ? "" : undefined}
        className={`group relative z-10 flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors duration-200 ${
          active ? "text-strong" : "text-muted hover:bg-ink-700/70 hover:text-strong"
        } ${active && !glide ? "bg-ink-700" : ""}`}
      >
        <span className={`grid size-8 shrink-0 place-items-center transition-colors ${active ? "text-accent-400" : "text-muted group-hover:text-strong"}`}>
          <Icon className="size-[18px]" aria-hidden />
        </span>
        <span className="sb-label">{label}</span>
        <span role="tooltip" className="sb-tip">{label}</span>
      </Link>
    );
  };

  const navLinks = (onNavigate?: () => void, glide = false) =>
    GROUPS.map(({ title, hrefs }) => {
      const g = items.filter((n) => hrefs.includes(n.href));
      if (!g.length) return null;
      return (
        <div key={title} className="mb-5">
          <p className="sb-label mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-muted">{title}</p>
          <div className="sb-rule mx-3 mb-2 hidden h-px bg-line-soft" />
          <div className="space-y-1">{g.map((n) => link(n, onNavigate, glide))}</div>
        </div>
      );
    });

  const routes: SearchRoute[] = [
    { href: "/payments/new", label: "Add payment", group: "Actions" },
    { href: "/clients/new", label: "Add client", group: "Actions" },
    ...items.map((n) => ({ href: n.href, label: n.label, group: "Pages" as const })),
  ];
  const menuItem = "flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-body transition hover:bg-ink-700 hover:text-strong";

  const initials = name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const userBlock = (
    <div className="p-3">
      <div className="border-t border-line-soft pt-3">
        <div className="sb-row mb-3 flex items-center gap-3">
          <span className="avatar size-10">{initials}</span>
          <div className="sb-label min-w-0">
            <p className="truncate text-sm font-semibold text-strong">{name}</p>
            <p className="text-xs capitalize text-muted"><span className="mr-1.5 inline-block size-1.5 rounded-full bg-ok" />{role}</p>
          </div>
        </div>
        <div className="sb-label mb-2"><InstallButton /></div>
        <form action={logout}>
          <button type="submit" className="btn-ghost w-full" aria-label="Log out">
            <LogOut className="size-4" aria-hidden /> <span className="sb-label">Log out</span>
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
      <RouteProgress />

      <aside className="sb fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-line-soft bg-ink-900 lg:flex print:!hidden">
        <div className="relative mx-4 mb-6 flex items-center justify-between border-b border-line-soft pb-5 pt-6">
          <span className="sb-label"><Logo /></span>
          <span className="sb-mini hidden"><LogoMark size={26} /></span>
        </div>
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-pressed={collapsed}
          className="absolute -right-3.5 top-7 z-40 grid size-7 place-items-center rounded-full border border-line bg-ink-800 text-muted shadow-lg transition hover:scale-110 hover:text-strong"
        >
          <ChevronsLeft className={`size-4 transition-transform duration-300 ${collapsed ? "rotate-180" : ""}`} aria-hidden />
        </button>
        <nav ref={navRef} aria-label="Main" className="relative flex-1 overflow-x-clip overflow-y-auto px-3">
          {pill && (
            <span
              aria-hidden
              className="nav-pill pointer-events-none absolute left-3 right-3 z-0 rounded-xl bg-ink-700"
              style={{ transform: `translateY(${pill.top}px)`, height: pill.height }}
            >
              <span className="absolute -left-3 bottom-3 top-3 w-0.5 rounded-r-full bg-accent-400" />
            </span>
          )}
          {navLinks(undefined, true)}
        </nav>
        {userBlock}
      </aside>

      <div className="sb-offset print:!pl-0">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line-soft bg-[var(--glass-strong)] px-4 backdrop-blur sm:px-8 print:!hidden">
          <span className="lg:hidden"><LogoMark size={24} /></span>
          <Breadcrumbs />
          <div className="ml-auto flex items-center gap-2">
            <CommandSearch routes={routes} />
            <Menu label="Quick actions" triggerClass="btn-primary hidden sm:inline-flex" trigger={<><Plus className="size-4" aria-hidden /> New</>}>
              <Link href="/payments/new" className={menuItem}><Wallet className="size-4 text-accent-400" aria-hidden /> Add payment</Link>
              <Link href="/clients/new" className={menuItem}><Users className="size-4 text-accent-400" aria-hidden /> Add client</Link>
            </Menu>
            <NotificationBell />
            <ThemeToggle />
            <span className="hidden sm:block">
              <Menu label="Your account" triggerClass="avatar size-10 cursor-pointer transition hover:border-accent-400" trigger={initials}>
                <div className="border-b border-line-soft px-3 pb-2.5 pt-1.5">
                  <p className="truncate text-sm font-bold text-strong">{name}</p>
                  <p className="text-xs capitalize text-muted">{role}</p>
                </div>
                <div className="pt-1.5">
                  <Link href="/account" className={menuItem}><KeyRound className="size-4" aria-hidden /> My account</Link>
                  {role === "owner" && <Link href="/settings" className={menuItem}><SettingsIcon className="size-4" aria-hidden /> Business settings</Link>}
                  <form action={logout}><button type="submit" className={menuItem}><LogOut className="size-4" aria-hidden /> Log out</button></form>
                </div>
              </Menu>
            </span>
          </div>
        </header>

        <main id="content" className="mx-auto max-w-7xl px-4 py-6 pb-32 sm:px-8 lg:py-10 lg:pb-12">
          {children}
        </main>
      </div>

      {/* Mobile bottom tab bar */}
      <nav aria-label="Primary" className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 grid grid-cols-5 rounded-2xl border border-line bg-ink-900 p-1 shadow-[var(--shadow-pop)] lg:hidden print:!hidden">
        {NAV.filter((n) => n.tab).map(({ href, label, icon: Icon }) => {
          const active = isActive(href);
          return (
            <Link key={href} href={href} aria-current={active ? "page" : undefined}
              className={`flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold transition active:scale-95 ${active ? "bg-ink-700 text-accent-400" : "text-muted"}`}>
              <Icon className={`size-5 transition-transform ${active ? "-translate-y-0.5 scale-110" : ""}`} aria-hidden />{label}
            </Link>
          );
        })}
        <button ref={moreBtn} type="button" onClick={() => setMore(true)} aria-label="More menu" aria-haspopup="dialog" aria-expanded={more}
          className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-muted active:scale-95">
          <MoreHorizontal className="size-5" aria-hidden />More
        </button>
      </nav>

      {more && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" tabIndex={-1} aria-hidden className="absolute inset-0 bg-black/70 [animation:fade-in_0.2s_both]" onClick={() => setMore(false)} />
          <aside ref={sheet} className="sheet-enter absolute inset-x-3 bottom-3 max-h-[88vh] overflow-y-auto rounded-3xl border border-line bg-ink-900 pb-1">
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

/** Thin gradient bar that sweeps across the top on every route change. */
function RouteProgress() {
  const path = usePathname();
  const first = useRef(true);
  const [key, setKey] = useState(0);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setKey((k) => k + 1);
  }, [path]);
  if (key === 0) return null;
  return <span key={key} aria-hidden className="route-bar pointer-events-none fixed inset-x-0 top-0 z-[80] h-[2px] bg-accent-400 print:hidden" />;
}
