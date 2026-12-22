import type { MetadataRoute } from "next";

/** Makes the site installable as an app (Add to Home Screen / Install app). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Digital Ads Expert CRM",
    short_name: "DAE CRM",
    description: "Clients, payments and reminders for Digital Ads Expert",
    id: "/",
    start_url: "/",
    scope: "/",
    lang: "en",
    categories: ["business", "productivity", "finance"],
    display: "standalone",
    orientation: "portrait",
    background_color: "#080a0d",
    theme_color: "#080a0d",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Add payment", url: "/payments/new" },
      { name: "Add client", url: "/clients/new" },
      { name: "Reminders", url: "/reminders" },
    ],
  };
}
