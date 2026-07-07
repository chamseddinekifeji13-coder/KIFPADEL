import type { MetadataRoute } from "next";

/**
 * Web App Manifest — servi automatiquement par Next.js à /manifest.webmanifest.
 * Aligné avec la stratégie PWA Kifpadel (standalone, iOS + Android).
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/fr",
    name: "Kifpadel",
    short_name: "Kifpadel",
    description:
      "Réservez un terrain de padel, trouvez des partenaires et rejoignez des matchs dans les clubs de Tunisie.",
    lang: "fr",
    start_url: "/fr",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "browser"],
    background_color: "#F4F7FB",
    theme_color: "#0284C7",
    orientation: "portrait",
    icons: [
      {
        src: "/icons/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
