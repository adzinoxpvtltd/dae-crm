"use client";

import { useState } from "react";
import { formatINR, formatINRCompact } from "@/lib/utils";

/** Dependency-free SVG charts with hover/focus tooltips. Colors come from the theme variables. */

export interface Slice { label: string; value: number; color: string }

export function Donut({ data, title }: { data: Slice[]; title: string }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const R = 42, C = 2 * Math.PI * R;
  let offset = 0;
  return (
    <div className="flex flex-wrap items-center gap-6">
      <svg viewBox="0 0 120 120" className="size-36 shrink-0 [animation:donut-in_1.1s_cubic-bezier(0.22,1,0.36,1)_both]" role="img" aria-label={`${title}: ${data.map((d) => `${d.label} ${formatINR(d.value)}`).join(", ")}`}>
        <circle cx="60" cy="60" r={R} fill="none" stroke="var(--ink-700)" strokeWidth="12" />
        {total > 0 && data.map((d) => {
          const len = (d.value / total) * C;
          const el = (
            <circle
              key={d.label} cx="60" cy="60" r={R} fill="none" stroke={d.color} strokeWidth="12" strokeLinecap="round"
              strokeDasharray={`${Math.max(0, len - 5)} ${C - Math.max(0, len - 5)}`} strokeDashoffset={-(offset + 2.5)} transform="rotate(-90 60 60)"
            />
          );
          offset += len;
          return el;
        })}
        <text x="60" y="57" textAnchor="middle" fontSize="9" fill="var(--muted)">TOTAL</text>
        <text x="60" y="73" textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--strong)">{formatINRCompact(total)}</text>
      </svg>
      <ul className="min-w-40 flex-1 space-y-2 text-sm">
        {data.map((d) => (
          <li key={d.label} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2"><span className="size-2.5 rounded-full" style={{ background: d.color }} />{d.label}</span>
            <span className="text-muted">{formatINR(d.value)} <span className="text-xs">({total ? Math.round((d.value / total) * 100) : 0}%)</span></span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export interface Pair { label: string; expected: number; received: number; /** Unambiguous period name for the readout and table. */ full?: string }

/** Rounds the axis top up so the gridline values are easy to read. */
function niceMax(v: number): number {
  const unit = 10 ** Math.floor(Math.log10(v));
  return ([1, 2, 2.5, 4, 5, 10].find((s) => s * unit >= v) ?? 10) * unit;
}

export function GroupedBars({ data, title }: { data: Pair[]; title: string }) {
  const [active, setActive] = useState<number | null>(null);
  const W = 600, H = 250, padL = 62, padB = 34, padT = 14;
  const max = niceMax(Math.max(1, ...data.flatMap((d) => [d.expected, d.received])));
  const slot = (W - padL) / data.length;
  const bw = Math.min(18, slot / 3);
  const h = (v: number) => (v / max) * (H - padB - padT);
  const current = data[active ?? data.length - 1];
  // Axis text is in viewBox units, so it is set larger on small screens where the chart is scaled down.
  const axis = "text-[19px] sm:text-[12px]";
  return (
    <figure>
      <p className="mb-3 text-sm text-muted" aria-hidden>
        <span className="font-bold text-strong">{current.full ?? current.label}</span>: received <span className="font-bold text-strong">{formatINR(current.received)}</span>, expected {formatINR(current.expected)}
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="group" aria-label={`${title}. A data table follows the chart.`}>
        <defs>
          <linearGradient id="bar-g" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--accent-300)" />
            <stop offset="1" stopColor="var(--accent-700)" />
          </linearGradient>
        </defs>
        {[0, 0.5, 1].map((g) => (
          <g key={g} aria-hidden>
            <line x1={padL} x2={W} y1={H - padB - h(max * g)} y2={H - padB - h(max * g)} stroke="var(--line)" strokeDasharray={g ? "3 5" : undefined} />
            <text x={padL - 8} y={H - padB - h(max * g) + 4} textAnchor="end" fill="var(--muted)" className={axis}>{formatINRCompact(max * g)}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const cx = padL + slot * i + slot / 2;
          const on = d === current;
          return (
            <g key={d.label}>
              <rect x={padL + slot * i} y={0} width={slot} height={H} fill={on ? "var(--accent-500)" : "transparent"} opacity={on ? 0.08 : 1}
                tabIndex={0} role="img" onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)} onFocus={() => setActive(i)} onBlur={() => setActive(null)}
                aria-label={`${d.full ?? d.label}: expected ${formatINR(d.expected)}, received ${formatINR(d.received)}`} />
              <rect x={cx - bw - 2} y={H - padB - h(d.expected)} width={bw} height={Math.max(2, h(d.expected))} rx="4" fill="var(--muted)" opacity="0.7" pointerEvents="none" style={{ transformBox: "fill-box", transformOrigin: "50% 100%", animation: `bar-in 0.9s cubic-bezier(0.22,1,0.36,1) ${i * 60}ms both` }} />
              <rect x={cx + 2} y={H - padB - h(d.received)} width={bw} height={Math.max(2, h(d.received))} rx="4" fill="url(#bar-g)" pointerEvents="none" style={{ transformBox: "fill-box", transformOrigin: "50% 100%", animation: `bar-in 0.9s cubic-bezier(0.22,1,0.36,1) ${i * 60 + 120}ms both` }} />
              <text x={cx} y={H - 9} textAnchor="middle" fill="var(--muted)" className={axis} aria-hidden>{d.label}</text>
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-2 flex gap-4 text-xs text-muted">
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm opacity-70" style={{ background: "var(--muted)" }} />Expected</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: "var(--accent-400)" }} />Received</span>
      </figcaption>
      <div className="sr-only">
        <table>
          <caption>{title}</caption>
          <thead><tr><th scope="col">Month</th><th scope="col">Expected</th><th scope="col">Received</th></tr></thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.label}><th scope="row">{d.full ?? d.label}</th><td>{formatINR(d.expected)}</td><td>{formatINR(d.received)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
