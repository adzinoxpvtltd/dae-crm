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
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-line-soft pb-6">
      <div className="min-w-0">
        <h1 className="display text-3xl leading-tight sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-2 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function SectionTitle({ icon: Icon, title, hint, id }: { icon?: LucideIcon; title: string; hint?: string; id?: string }) {
  return (
    <div className="mb-5 flex items-start gap-3">
      {Icon && <span className="avatar size-9"><Icon className="size-[18px]" aria-hidden /></span>}
      <div>
        <h2 id={id} className="display text-lg leading-6">{title}</h2>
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
  const color = { default: "", accent: "!text-accent-400", ok: "!text-ok", bad: "!text-bad" }[tone];
  return (
    <div className="card card-hover">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-semibold text-muted">{label}</p>
        {Icon && <Icon className="size-4 shrink-0 text-faint" aria-hidden />}
      </div>
      <p className={`figure mt-3 text-[1.7rem] leading-none ${color}`}><CountText text={value} /></p>
      <div className="mt-2 flex min-h-4 flex-wrap items-center gap-2 text-xs text-muted">
        {trend !== undefined && trend !== null && (
          <span className={`inline-flex items-center gap-0.5 font-bold ${trend >= 0 ? "text-ok" : "text-bad"}`}>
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
      <svg width="88" height="64" viewBox="0 0 88 64" fill="none" aria-hidden>
        <path d="M6 52h76" className="stroke-line" strokeWidth="1" />
        <rect x="20" y="12" width="48" height="40" rx="4" className="stroke-line" strokeWidth="1.5" />
        <path d="M29 24h30M29 32h20M29 40h25" className="stroke-faint" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M68 6l2.2 5.8L76 14l-5.8 2.2L68 22l-2.2-5.8L60 14l5.8-2.2z" className="fill-accent-400" />
      </svg>
      <p className="display text-lg">{title}</p>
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
        <table className="rows-in w-full min-w-[640px] divide-y divide-line-soft">{children}</table>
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
