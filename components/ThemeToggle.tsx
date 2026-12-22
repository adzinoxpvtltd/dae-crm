"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

type Theme = "dark" | "light";

/** Browser and installed-app chrome follows the theme too. */
const paintBar = (t: Theme) => document.querySelector('meta[name="theme-color"]')?.setAttribute("content", t === "light" ? "#fbf8f2" : "#080a0d");

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("dark");

  useEffect(() => {
    const current = document.documentElement.dataset.theme === "light" ? "light" : "dark";
    setTheme(current);
    paintBar(current);
  }, []);

  function toggle() {
    const next: Theme = theme === "dark" ? "light" : "dark";
    const apply = () => {
      setTheme(next);
      document.documentElement.dataset.theme = next;
      paintBar(next);
    };
    // A short cross-fade where the browser supports it; instant for reduced motion and older browsers.
    const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    if (doc.startViewTransition && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) doc.startViewTransition(apply);
    else apply();
    try {
      localStorage.setItem("dae-theme", next);
    } catch {
      /* storage unavailable: the choice just lasts for this visit */
    }
  }

  const label = theme === "dark" ? "Switch to light mode" : "Switch to dark mode";
  return (
    <button type="button" onClick={toggle} aria-label={label} title={label} className="btn-ghost size-10 p-0 max-sm:size-11">
      {theme === "dark" ? <Sun className="size-[18px]" aria-hidden /> : <Moon className="size-[18px]" aria-hidden />}
    </button>
  );
}
