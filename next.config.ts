import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The invoice PDF reads these font files at runtime, so they must be bundled with the API routes.
  outputFileTracingIncludes: {
    "/api/invoice/**/*": ["./assets/fonts/**/*", "./public/brand/dae-mark-clean.png"],
  },
  // Real client data used for local preview must never be bundled into a serverless function.
  outputFileTracingExcludes: {
    "/*": ["./local-data/**/*", "./samples/**/*"],
  },
  async headers() {
    return [
      {
        // The service worker must always be re-checked so updates reach users quickly.
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
        ],
      },
    ];
  },
};

export default nextConfig;
