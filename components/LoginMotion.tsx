"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

const KEY = "dae-motion";

/** The loop is extra: it is only fetched where it will be seen and the device can afford it. */
function allowed() {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean; effectiveType?: string } };
  return (
    matchMedia("(min-width: 1024px)").matches &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches &&
    document.documentElement.dataset.theme !== "light" &&
    !nav.connection?.saveData &&
    !/2g|3g/.test(nav.connection?.effectiveType ?? "") &&
    (nav.hardwareConcurrency ?? 8) > 4 &&
    (nav.deviceMemory ?? 8) >= 4
  );
}

/**
 * Cinematic background of the sign-in panel, rendered with HyperFrames (source: motion/login).
 * The still picture behind it is plain CSS, so it shows without JavaScript and for reduced motion.
 */
export function LoginMotion() {
  const video = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const sync = useRef<() => void>(() => {});

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    pausedRef.current = localStorage.getItem(KEY) === "off";
    setPaused(pausedRef.current);
    let visible = true;
    let idle = false;

    const update = () => {
      const fits = allowed();
      // The same still as the CSS behind it: the video has a picture at once, long before its first frame.
      if (fits && !el.poster) el.poster = "/motion/login-poster.jpg";
      const can = idle && fits;
      setReady(can);
      if (!can || pausedRef.current || !visible || document.hidden) return el.pause();
      if (!el.firstChild) {
        for (const type of ["webm", "mp4"]) {
          const s = document.createElement("source");
          s.src = `/motion/login-loop.${type}`;
          s.type = `video/${type}`;
          el.appendChild(s);
        }
        el.load();
      }
      el.play().catch(() => undefined); // autoplay refused: the still picture stays
    };
    sync.current = update;

    const start = () => { idle = true; update(); };
    const later = () => window.setTimeout(start, 600); // after the form is usable
    if (document.readyState === "complete") later();
    else window.addEventListener("load", later, { once: true });

    const io = new IntersectionObserver((e) => { visible = !!e[0]?.isIntersecting; update(); });
    io.observe(el.parentElement!);
    const theme = new MutationObserver(update);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const queries = [matchMedia("(min-width: 1024px)"), matchMedia("(prefers-reduced-motion: reduce)")];
    queries.forEach((q) => q.addEventListener("change", update));
    document.addEventListener("visibilitychange", update);
    return () => {
      window.removeEventListener("load", later);
      io.disconnect();
      theme.disconnect();
      queries.forEach((q) => q.removeEventListener("change", update));
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  const toggle = () => {
    pausedRef.current = !pausedRef.current;
    localStorage.setItem(KEY, pausedRef.current ? "off" : "on");
    setPaused(pausedRef.current);
    sync.current();
  };

  return (
    <>
      <div className="cine" aria-hidden>
        <video ref={video} muted loop playsInline preload="none" tabIndex={-1} />
      </div>
      {ready && (
        <button type="button" onClick={toggle} className="absolute bottom-4 right-4 hidden items-center gap-1.5 rounded-lg border border-line bg-ink-900 px-2.5 py-1.5 text-xs text-muted transition hover:text-strong lg:inline-flex">
          {paused ? <Play className="size-3.5" aria-hidden /> : <Pause className="size-3.5" aria-hidden />}
          {paused ? "Play motion" : "Pause motion"}
        </button>
      )}
    </>
  );
}
