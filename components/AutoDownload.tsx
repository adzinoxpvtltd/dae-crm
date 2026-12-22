"use client";

import { useEffect, useRef } from "react";

/** Starts a file download once when the page opens (used right after a payment is saved). */
export function AutoDownload({ href }: { href: string }) {
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    const a = document.createElement("a");
    a.href = href;
    a.download = "";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }, [href]);
  return null;
}
