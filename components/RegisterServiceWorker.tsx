"use client";

import { useEffect } from "react";
import "./install-store"; // start listening for the install event on every page

/** Registers the install/offline service worker. Production only, so local development is not affected. */
export function RegisterServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      /* the app works without it */
    });
  }, []);
  return null;
}
