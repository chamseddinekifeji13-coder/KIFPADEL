import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";

import { RegisterServiceWorker } from "@/modules/pwa/register-sw";
import { PwaSessionGuard } from "@/modules/pwa/session-guard";
import { PwaUpdateNotifier } from "@/modules/pwa/update-notifier";

import "@/styles/globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const SITE_URL = "https://www.kifpadel.tn";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0284C7",
  interactiveWidget: "resizes-content",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  formatDetection: {
    telephone: false,
    email: false,
    address: false,
  },
  title: {
    default: "Kifpadel — Réservez et jouez au Padel en Tunisie",
    template: "%s · Kifpadel",
  },
  description:
    "Kifpadel est la plateforme n°1 en Tunisie pour réserver un terrain de padel, trouver des partenaires et rejoindre des matchs ouverts dans les meilleurs clubs.",
  applicationName: "Kifpadel",
  appleWebApp: {
    capable: true,
    title: "Kifpadel",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { url: "/icons/icon.svg", type: "image/svg+xml" },
    ],
    shortcut: "/icons/icon-192.png",
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  alternates: {
    canonical: "/",
    languages: {
      fr: "/fr",
      en: "/en",
    },
  },
  openGraph: {
    type: "website",
    siteName: "Kifpadel",
    title: "Kifpadel — Réservez et jouez au Padel en Tunisie",
    description:
      "Réservez un terrain, trouvez des partenaires et rejoignez des matchs ouverts dans les meilleurs clubs de padel de Tunisie.",
    url: "/",
    locale: "fr_FR",
  },
  twitter: {
    card: "summary_large_image",
    title: "Kifpadel — Réservez et jouez au Padel en Tunisie",
    description:
      "Réservez un terrain, trouvez des partenaires et rejoignez des matchs ouverts dans les meilleurs clubs de padel de Tunisie.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fr"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <RegisterServiceWorker />
        <PwaSessionGuard />
        <PwaUpdateNotifier />
        {children}
      </body>
    </html>
  );
}
