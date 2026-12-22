"use client";

import { useState } from "react";
import { formatINR, formatINRCompact } from "@/lib/utils";

/** Dependency-free SVG charts with hover/focus tooltips. Colors come from the theme variables. */

export interface Point { label: string; value: number }

export function AreaChart({ data, title }: { data: Point[]; title: string }) {
  const [active, setActive] = useState<number | null>(null);
  const W = 600, H = 260, padL = 28, padR = 28, padT = 28, padB = 28;
  const max = Math.max(1, ...data.map((d) => d.value));
  const x = (i: number) => padL + (data.length === 1 ? (W - padL - padR) / 2 : (i * (W - padL - padR)) / (data.length - 1));
  const y = (v: number) => padT + (1 - v / max) * (H - padT - padB);
  const line = data.map((d, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)} ${y(d.value).toFixed(1)}`).join(" ");
  const area = `${line} L${x(data.length - 1).toFixed(1)} ${H - padB} L${x(0).toFixed(1)} ${H - padB} Z`;
  const shown = active ?? data.length - 1;

  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="group" aria-label={`${title}: ${data.map((d) => `${d.label} ${formatINR(d.value)}`).join(", ")}`}>
        <defs>
          <linearGradient id="area-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--accent-500)" stopOpacity="0.5" />
            <stop offset="0.6" stopColor="var(--accent-500)" stopOpacity="0.12" />
            <stop offset="1" stopColor="var(--accent-500)" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="area-line" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="var(--accent-700)" />
            <stop offset="0.5" stopColor="var(--accent-400)" />
            <stop offset="1" stopColor="var(--accent-300)" />
          </linearGradient>
          <filter id="area-glow" x="-20%" y="-40%" width="140%" height="180%">
            <feGaussianBlur stdDeviation="5" />
          </filter>
        </defs>
        {[0.25, 0.5, 0.75, 1].map((g) => (
          <line key={g} x1={padL} x2={W - padR} y1={y(max * g)} y2={y(max * g)} stroke="var(--line)" strokeOpacity="0.7" strokeDasharray="3 6" />
        ))}
        <path d={area} fill="url(#area-fill)" />
        <path d={line} fill="none" stroke="url(#area-line)" strokeWidth="4" opacity="0.25" filter="url(#area-glow)" />
        <path d={line} fill="none" stroke="url(#area-line)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" pathLength="1" strokeDasharray="1" style={{ ["--len" as string]: 1, animation: "draw 1.2s cubic-bezier(0.22,1,0.36,1) both" }} />
        <line x1={x(shown)} x2={x(shown)} y1={padT} y2={H - padB} stroke="var(--accent-400)" strokeOpacity="0.35" strokeDasharray="2 4" pointerEvents="none" />
        {data.map((d, i) => (
          <g key={d.label}>
            <rect
              x={x(i) - 30} y={0} width={60} height={H}
              fill="transparent" tabIndex={0} role="img"
              onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(i)} onBlur={() => setActive(null)}
              aria-label={`${d.label}: ${formatINR(d.value)}`}
            />
            <circle cx={x(i)} cy={y(d.value)} r={i === shown ? 6 : 3.5} fill={i === shown ? "var(--accent-300)" : "var(--ink-900)"} stroke="url(#area-line)" strokeWidth="2.5" pointerEvents="none" />
            <text x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--muted)">{d.label}</text>
          </g>
        ))}
        <circle cx={x(shown)} cy={y(data[shown].value)} r="6" fill="none" stroke="var(--accent-400)" strokeWidth="2" pointerEvents="none" style={{ transformBox: "fill-box", transformOrigin: "center", animation: "ping-ring 2s cubic-bezier(0,0,0.2,1) infinite" }} />
        <g pointerEvents="none">
          <text x={Math.min(Math.max(x(shown), 70), W - 70)} y={y(data[shown].value) - 12} textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--strong)">
            {formatINRCompact(data[shown].value)}
          </text>
        </g>
      </svg>
    </figure>
  );
}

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

export interface Pair { label: string; expected: number; received: number }

export function GroupedBars({ data, title }: { data: Pair[]; title: string }) {
  const [active, setActive] = useState<number | null>(null);
  const W = 600, H = 220, padB = 28, padT = 26;
  const max = Math.max(1, ...data.flatMap((d) => [d.expected, d.received]));
  const slot = W / data.length;
  const bw = Math.min(18, slot / 3);
  const h = (v: number) => (v / max) * (H - padB - padT);
  const shown = active ?? data.length - 1;
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="group" aria-label={`${title}: ${data.map((d) => `${d.label} expected ${formatINR(d.expected)}, received ${formatINR(d.received)}`).join("; ")}`}>
        <defs>
          <linearGradient id="bar-g" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--accent-300)" />
            <stop offset="1" stopColor="var(--accent-700)" />
          </linearGradient>
        </defs>
        {[0.5, 1].map((g) => <line key={g} x1="0" x2={W} y1={H - padB - h(max * g)} y2={H - padB - h(max * g)} stroke="var(--line)" strokeDasharray="3 5" />)}
        {data.map((d, i) => {
          const cx = slot * i + slot / 2;
          return (
            <g key={d.label}>
              <rect x={slot * i} y={0} width={slot} height={H} fill={i === shown ? "var(--accent-500)" : "transparent"} opacity={i === shown ? 0.08 : 1}
                tabIndex={0} role="img" onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)} onFocus={() => setActive(i)} onBlur={() => setActive(null)}
                aria-label={`${d.label}: expected ${formatINR(d.expected)}, received ${formatINR(d.received)}`} />
              <rect x={cx - bw - 2} y={H - padB - h(d.expected)} width={bw} height={Math.max(2, h(d.expected))} rx="4" fill="var(--muted)" opacity="0.45" pointerEvents="none" style={{ transformBox: "fill-box", transformOrigin: "50% 100%", animation: `bar-in 0.9s cubic-bezier(0.22,1,0.36,1) ${i * 60}ms both` }} />
              <rect x={cx + 2} y={H - padB - h(d.received)} width={bw} height={Math.max(2, h(d.received))} rx="4" fill="url(#bar-g)" pointerEvents="none" style={{ transformBox: "fill-box", transformOrigin: "50% 100%", animation: `bar-in 0.9s cubic-bezier(0.22,1,0.36,1) ${i * 60 + 120}ms both` }} />
              <text x={cx} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--muted)">{d.label}</text>
            </g>
          );
        })}
        <text x={W / 2} y="14" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--strong)" pointerEvents="none">
          {data[shown].label}: received {formatINR(data[shown].received)} of {formatINR(data[shown].expected)}
        </text>
      </svg>
      <figcaption className="mt-2 flex gap-4 text-xs text-muted">
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm opacity-50" style={{ background: "var(--muted)" }} />Expected</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: "var(--accent-400)" }} />Received</span>
      </figcaption>
    </figure>
  );
}
