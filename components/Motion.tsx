"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Animates the number inside a formatted string (any prefix or suffix is kept, e.g. "₹3,40,000" or "74%").
 * The server renders the final text, so nothing jumps if JavaScript is slow or off.
 */
export function CountText({ text, duration = 500 }: { text: string; duration?: number }) {
  const m = /^(\D*?)(\d[\d,]*(?:\.\d+)?)([\s\S]*)$/.exec(text);
  const ref = useRef<HTMLSpanElement>(null);
  const played = useRef(false);
  const [shown, setShown] = useState(text);

  // Runs before the first paint, so the final number never flashes before the count starts.
  useIsoLayoutEffect(() => {
    if (played.current) { setShown(text); return; } // a refresh with new data just shows the new value
    if (!m || reduced()) return;
    const [, pre, num, post] = m;
    const target = Number(num.replace(/,/g, ""));
    const decimals = num.includes(".") ? num.split(".")[1].length : 0;
    if (!Number.isFinite(target) || target === 0) return;
    const fmt = new Intl.NumberFormat("en-IN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
    // Only a number already on screen counts up. One further down keeps its real value, never a placeholder zero.
    const box = ref.current?.getBoundingClientRect();
    if (!box || box.bottom < 0 || box.top > window.innerHeight) return;
    played.current = true;
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.max(0, Math.min(1, (now - t0) / duration));
      const eased = p === 1 ? 1 : 1 - Math.pow(2, -10 * p);
      setShown(`${pre}${fmt.format(target * eased)}${post}`);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    setShown(`${pre}${fmt.format(0)}${post}`);
    raf = requestAnimationFrame(tick);
    // A background tab or printing must still end on the real figure.
    const settle = () => { cancelAnimationFrame(raf); setShown(text); };
    const timer = window.setTimeout(settle, duration + 100);
    window.addEventListener("beforeprint", settle);
    return () => { cancelAnimationFrame(raf); window.clearTimeout(timer); window.removeEventListener("beforeprint", settle); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, duration]);

  return <span ref={ref}>{shown}</span>;
}

/** Fades a block in when it scrolls into view. Content stays visible without JavaScript and for reduced motion. */
export function Reveal({ children, delay = 0, className = "" }: { children: React.ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"idle" | "armed" | "in">("idle");

  useEffect(() => {
    const el = ref.current;
    if (!el || reduced() || !("IntersectionObserver" in window)) return;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.92) return; // already on screen: leave it alone
    setState("armed");
    const io = new IntersectionObserver((e) => { if (e[0]?.isIntersecting) { setState("in"); io.disconnect(); } }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`${className} ${state === "armed" ? "reveal-armed" : state === "in" ? "reveal-in" : ""}`}
      style={{ ["--d" as string]: `${delay}ms` }}
    >
      {children}
    </div>
  );
}
