import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { PaymentState } from "@/lib/finance";
import { daysUntil } from "@/lib/utils";
import { FieldError } from "./ActionForm";
import { CountText } from "./Motion";

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-strong sm:text-[2rem]">{title}</h1>
        {subtitle && <p className="mt-1.5 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function SectionTitle({ icon: Icon, title, hint, id }: { icon?: LucideIcon; title: string; hint?: string; id?: string }) {
  return (
    <div className="mb-5 flex items-start gap-3">
      {Icon && <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[image:var(--btn-grad)] text-white shadow-[0_8px_20px_-8px_rgb(76_99_255/0.9)]"><Icon className="size-5" aria-hidden /></span>}
      <div>
        <h2 id={id} className="text-base font-bold tracking-tight text-strong">{title}</h2>
        {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
      </div>
    </div>
  );
}

export function StatCard({
  label,
  value,
  tone = "default",
  hint,
  icon: Icon,
  trend,
}: {
  label: string;
  value: string;
  tone?: "default" | "accent" | "ok" | "bad";
  hint?: string;
  icon?: LucideIcon;
  /** Percentage change vs the previous period. null = no comparison available. */
  trend?: number | null;
}) {
  const color = { default: "text-strong", accent: "text-strong", ok: "text-ok", bad: "text-bad" }[tone];
  const iconBg = {
    default: "bg-ink-700/80 text-muted ring-1 ring-line",
    accent: "bg-[image:var(--btn-grad)] text-white shadow-[0_8px_20px_-8px_rgb(76_99_255/0.9)]",
    ok: "bg-ok/15 text-ok ring-1 ring-ok/30",
    bad: "bg-bad/15 text-bad ring-1 ring-bad/30",
  }[tone];
  const bar = { default: "from-line to-transparent", accent: "from-accent-500 to-violet/0", ok: "from-ok to-ok/0", bad: "from-bad to-bad/0" }[tone];
  return (
    <div className="card card-hover group overflow-hidden">
      <span aria-hidden className={`absolute inset-x-0 top-0 h-px bg-gradient-to-r ${bar} opacity-80`} />
      <div aria-hidden className="pointer-events-none absolute -right-8 -top-10 size-28 rounded-full bg-accent-500/10 blur-2xl transition duration-500 group-hover:bg-accent-500/20" />
      <div className="relative flex items-start justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">{label}</p>
        {Icon && <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${iconBg}`}><Icon className="size-[18px]" aria-hidden /></span>}
      </div>
      <p className={`relative mt-4 text-[1.65rem] font-extrabold leading-none tracking-tight ${color}`}><CountText text={value} /></p>
      <div className="relative mt-2.5 flex min-h-4 flex-wrap items-center gap-2 text-xs text-muted">
        {trend !== undefined && trend !== null && (
          <span className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-bold ${trend >= 0 ? "bg-ok/12 text-ok" : "bg-bad/12 text-bad"}`}>
            {trend >= 0 ? <ArrowUpRight className="size-3.5" aria-hidden /> : <ArrowDownRight className="size-3.5" aria-hidden />}
            {Math.abs(trend)}%
          </span>
        )}
        {hint && <span>{hint}</span>}
      </div>
    </div>
  );
}

const STATE_STYLE: Record<string, string> = {
  Paid: "border-ok/40 bg-ok/10 text-ok",
  Partial: "border-warn/40 bg-warn/10 text-warn",
  Unpaid: "border-line bg-ink-700/60 text-muted",
  Overdue: "border-bad/40 bg-bad/10 text-bad",
  Pending: "border-warn/40 bg-warn/10 text-warn",
  Approved: "border-ok/40 bg-ok/10 text-ok",
  Sent: "border-info/40 bg-info/10 text-info",
  Rejected: "border-bad/40 bg-bad/10 text-bad",
  Cancelled: "border-line bg-ink-700/60 text-muted",
  valid: "border-ok/40 bg-ok/10 text-ok",
  void: "border-bad/40 bg-bad/10 text-bad",
  active: "border-ok/40 bg-ok/10 text-ok",
  inactive: "border-line bg-ink-700/60 text-muted",
  archived: "border-line bg-ink-700/60 text-muted",
};

export function Badge({ value }: { value: PaymentState | string }) {
  return <span className={`badge ${STATE_STYLE[value] ?? STATE_STYLE.Unpaid}`}>{value}</span>;
}

/** "3 days left" / "Due today" / "5 days overdue" next to a due date. */
export function DueBadge({ date, show = true }: { date: string; show?: boolean }) {
  if (!show || !date) return null;
  const d = daysUntil(date);
  const [text, cls] =
    d < 0 ? [`${-d} day${d === -1 ? "" : "s"} overdue`, "text-bad"]
    : d === 0 ? ["Due today", "font-semibold text-warn"]
    : d <= 7 ? [`${d} day${d === 1 ? "" : "s"} left`, "text-warn"]
    : [`${d} days left`, "text-muted"];
  return <span className={`block text-xs ${cls}`}>{text}</span>;
}

export function Empty({ title, hint, action }: { title: string; hint?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
      <div className="relative">
        <div aria-hidden className="absolute inset-0 -z-10 scale-150 rounded-full bg-accent-500/20 blur-2xl" />
        <svg width="104" height="88" viewBox="0 0 96 80" fill="none" aria-hidden>
          <defs>
            <linearGradient id="empty-g" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#22d3ee" />
              <stop offset="0.5" stopColor="#4c63ff" />
              <stop offset="1" stopColor="#8b5cf6" />
            </linearGradient>
          </defs>
          <rect x="14" y="14" width="68" height="52" rx="12" className="fill-ink-700 stroke-line" strokeWidth="1.5" />
          <rect x="24" y="26" width="30" height="6" rx="3" className="fill-line" />
          <rect x="24" y="38" width="48" height="6" rx="3" className="fill-line" />
          <rect x="24" y="50" width="22" height="6" rx="3" className="fill-line" />
          <circle cx="74" cy="56" r="14" fill="url(#empty-g)" />
          <path d="M74 50v12M68 56h12" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      </div>
      <p className="font-bold text-strong">{title}</p>
      {hint && <p className="max-w-sm text-sm text-muted">{hint}</p>}
      {action}
    </div>
  );
}

export function Field({
  label,
  htmlFor,
  children,
  hint,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <div className="group/field">
      <label htmlFor={htmlFor} className="label transition-colors duration-200 group-focus-within/field:text-accent-400">{label}</label>
      {children}
      <FieldError name={htmlFor} />
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function TableWrap({ children }: { children: React.ReactNode }) {
  return (
    <div className="card overflow-hidden p-0">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] divide-y divide-line-soft">{children}</table>
      </div>
    </div>
  );
}

/** Column header that sorts through the URL (?sort=field&dir=asc|desc). */
export function SortTh({
  label,
  field,
  basePath,
  params,
  sort,
  dir,
}: {
  label: string;
  field: string;
  basePath: string;
  params: Record<string, string | undefined>;
  sort?: string;
  dir?: string;
}) {
  const active = sort === field;
  const nextDir = active && dir === "asc" ? "desc" : "asc";
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) q.set(k, v);
  q.set("sort", field);
  q.set("dir", nextDir);
  return (
    <th className="th" aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : "none"}>
      <Link href={`${basePath}?${q}`} className="inline-flex items-center gap-1 hover:text-strong">
        {label}
        {active ? (dir === "asc" ? <ChevronUp className="size-3.5" aria-hidden /> : <ChevronDown className="size-3.5" aria-hidden />) : null}
      </Link>
    </th>
  );
}

export const PAGE_SIZE = 15;

export function paginate<T>(items: T[], page: number) {
  const pages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const current = Math.min(Math.max(1, page), pages);
  return { rows: items.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE), current, pages, total: items.length };
}

export function Pagination({
  current,
  pages,
  total,
  basePath,
  params,
}: {
  current: number;
  pages: number;
  total: number;
  basePath: string;
  params: Record<string, string | undefined>;
}) {
  if (pages <= 1) return <p className="mt-3 text-xs text-muted">{total} record(s)</p>;
  const href = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) q.set(k, v);
    q.set("page", String(p));
    return `${basePath}?${q.toString()}`;
  };
  return (
    <div className="mt-4 flex items-center justify-between text-sm text-muted">
      <span>{total} records</span>
      <div className="flex items-center gap-2">
        {current > 1 ? (
          <Link href={href(current - 1)} className="btn-ghost" aria-label="Previous page"><ChevronLeft className="size-4" /></Link>
        ) : null}
        <span>Page {current} of {pages}</span>
        {current < pages ? (
          <Link href={href(current + 1)} className="btn-ghost" aria-label="Next page"><ChevronRight className="size-4" /></Link>
        ) : null}
      </div>
    </div>
  );
}

export function ErrorBanner({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="mb-4 rounded-xl border border-bad/40 bg-bad/10 px-3.5 py-2.5 text-sm text-bad">
      {message}
    </p>
  );
}

/** Sorts rows by a field from the URL. Unknown fields keep the given order. */
export function sortRows<T>(rows: T[], sort: string | undefined, dir: string | undefined, getters: Record<string, (r: T) => string | number>): T[] {
  const get = sort ? getters[sort] : undefined;
  if (!get) return rows;
  const sign = dir === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const x = get(a);
    const y = get(b);
    return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y))) * sign;
  });
}

/** Endless scrolling strip of live items (pauses on hover). */
export function Ticker({ items }: { items: { tone: "ok" | "warn" | "bad" | "info"; text: string }[] }) {
  if (items.length === 0) return null;
  const dot = { ok: "bg-ok text-ok", warn: "bg-warn text-warn", bad: "bg-bad text-bad", info: "bg-info text-info" };
  const row = (suffix: string) =>
    items.map((it, i) => (
      <span key={`${suffix}${i}`} className="inline-flex shrink-0 items-center gap-2.5 rounded-full border border-line-soft bg-ink-800/60 px-4 py-2 text-sm text-body backdrop-blur">
        <span className={`ping size-2 rounded-full ${dot[it.tone]}`} aria-hidden />
        {it.text}
      </span>
    ));
  return (
    <div className="ticker mb-6" role="marquee" aria-label="Live activity">
      <div className="ticker-track">{row("a")}{row("b")}</div>
    </div>
  );
}

/** Loading placeholder shaped like a list page: title, summary tiles, filter bar and table rows. */
export function ListSkeleton({ tiles = 3, rows = 7 }: { tiles?: number; rows?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="skeleton mb-2 h-9 w-56" />
      <div className="skeleton mb-8 h-4 w-72 max-w-full" />
      <div className={`mb-6 grid gap-4 ${tiles === 4 ? "grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-3"}`}>
        {Array.from({ length: tiles }).map((_, i) => <div key={i} className="skeleton h-[84px]" style={{ animationDelay: `${i * 120}ms` }} />)}
      </div>
      <div className="skeleton mb-6 h-[68px]" />
      <div className="card overflow-hidden p-0">
        <div className="skeleton h-12 rounded-none" />
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 border-t border-line-soft px-4 py-4">
            <div className="skeleton size-9 shrink-0 rounded-xl" />
            <div className="skeleton h-4 flex-1" style={{ maxWidth: `${55 + ((i * 17) % 35)}%` }} />
            <div className="skeleton hidden h-4 w-24 sm:block" />
            <div className="skeleton h-6 w-16 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
