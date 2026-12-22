import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import Script from "next/script";
import { AuroraBackground } from "@/components/AuroraBackground";
import { SpotlightEffect } from "@/components/Motion";
import { RegisterServiceWorker } from "@/components/RegisterServiceWorker";
import { NoticeFromUrl, ToastProvider } from "@/components/Toast";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Digital Ads Expert CRM", template: "%s | Digital Ads Expert" },
  description: "Clients, payments and reminders for Digital Ads Expert",
  robots: { index: false, follow: false },
  applicationName: "DAE CRM",
  icons: { apple: "/icons/apple-180.png" },
  appleWebApp: { capable: true, title: "DAE CRM", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = { themeColor: "#060a13", viewportFit: "cover" };

// Runs before paint so a saved light theme does not flash dark first.
const themeScript = `try{var t=localStorage.getItem("dae-theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t;if(localStorage.getItem("dae-sidebar")==="collapsed")document.documentElement.dataset.sidebar="collapsed"}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={jakarta.variable} suppressHydrationWarning>
      <body className="min-h-screen antialiased">
        <Script id="theme-init" strategy="beforeInteractive">{themeScript}</Script>
        <AuroraBackground />
        <SpotlightEffect />
        <ToastProvider>
          {children}
          <Suspense fallback={null}>
            <NoticeFromUrl />
          </Suspense>
          <RegisterServiceWorker />
        </ToastProvider>
      </body>
    </html>
  );
}
