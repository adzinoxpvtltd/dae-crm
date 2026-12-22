"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { CheckCircle2, Download, Share, SquarePlus } from "lucide-react";
import { canPrompt, isStandalone, promptInstall, subscribe, wasInstalled } from "./install-store";

function useInstallState() {
  const prompt = useSyncExternalStore(subscribe, canPrompt, () => false);
  const installed = useSyncExternalStore(subscribe, wasInstalled, () => false);
  const [standalone, setStandalone] = useState(false);
  const [ios, setIos] = useState(false);
  useEffect(() => {
    setStandalone(isStandalone());
    const ua = navigator.userAgent;
    setIos(/iphone|ipad|ipod/i.test(ua) || (ua.includes("Mac") && navigator.maxTouchPoints > 1));
  }, []);
  return { prompt, installed: installed || standalone, ios };
}

/** Small button for the menu. Only appears when the browser says the app can be installed. */
export function InstallButton({ className = "btn-ghost w-full" }: { className?: string }) {
  const { prompt, installed } = useInstallState();
  if (!prompt || installed) return null;
  return (
    <button type="button" onClick={() => void promptInstall()} className={className}>
      <Download className="size-4" aria-hidden /> Install app
    </button>
  );
}

/** Account page card: a button when possible, otherwise clear steps for the user's device. */
export function InstallCard() {
  const { prompt, installed, ios } = useInstallState();

  return (
    <section className="card min-w-0 p-6" aria-labelledby="install">
      <h2 id="install" className="display mb-1 text-lg">Install as an app</h2>
      <p className="mb-4 text-sm text-muted">Opens from your home screen like an app, without the browser bar.</p>

      {installed ? (
        <p className="flex items-center gap-2 text-sm font-medium text-ok"><CheckCircle2 className="size-4" aria-hidden /> The app is installed on this device.</p>
      ) : prompt ? (
        <button type="button" onClick={() => void promptInstall()} className="btn-primary max-sm:min-h-11">
          <Download className="size-4" aria-hidden /> Install app
        </button>
      ) : ios ? (
        <ol className="space-y-2 text-sm text-body">
          <li className="flex items-start gap-2"><span className="font-semibold text-accent-400">1.</span> Open this page in <b className="text-strong">Safari</b> (not inside WhatsApp or Chrome).</li>
          <li className="flex items-start gap-2"><span className="font-semibold text-accent-400">2.</span> Tap the <Share className="mx-0.5 inline size-4" aria-hidden /> <b className="text-strong">Share</b> button.</li>
          <li className="flex items-start gap-2"><span className="font-semibold text-accent-400">3.</span> Choose <SquarePlus className="mx-0.5 inline size-4" aria-hidden /> <b className="text-strong">Add to Home Screen</b>, then Add.</li>
        </ol>
      ) : (
        <div className="space-y-3 text-sm text-body">
          <p>Your browser has not offered the install button yet. Try these:</p>
          <ul className="list-disc space-y-1.5 pl-5 text-muted">
            <li><b className="text-strong">Android Chrome:</b> tap the 3 dots menu, then <b className="text-strong">Install app</b> or <b className="text-strong">Add to Home screen</b>.</li>
            <li><b className="text-strong">Computer (Chrome/Edge):</b> click the install icon at the right end of the address bar, or the 3 dots menu, then <b className="text-strong">Install</b>.</li>
            <li>Open the site in <b className="text-strong">Chrome or Safari</b> itself, not inside WhatsApp, Instagram or another app.</li>
            <li>It only works on the live <b className="text-strong">https://</b> website, not on localhost or a preview link that asks you to log in to Vercel.</li>
            <li>If you use it in a private/incognito window, open a normal window instead.</li>
          </ul>
        </div>
      )}
    </section>
  );
}
