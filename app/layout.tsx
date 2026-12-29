import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import Script from "next/script";

import "./globals.css";
import { fontHeading, fontBody } from "./fonts";
import { QueryProvider } from "@/components/providers/query-provider";
import { SessionProvider } from "@/components/providers/session-provider";
import { PreferencesProvider } from "@/components/providers/preferences-provider";
import { ServiceWorkerProvider } from "@/components/providers/service-worker-provider";
import { MotionProvider } from "@/components/providers/motion-provider";
import { ThemeManager } from "@/components/providers/theme-manager";
import { LiveRegionProvider } from "@/components/providers/live-region-provider";
import { DemoAnalyticsProvider } from "@/components/providers/demo-analytics-provider";
import { AnalyticsInit } from "@/components/providers/analytics-init";
import { DemoPreferencesProvider } from "@/components/providers/demo-preferences-provider";
import { Toaster } from "@/components/ui/sonner";
import { getSiteUrl } from "@/lib/seo";
import { CookieBanner } from "@/components/shared/cookie-banner";
import { BackToTop } from "@/components/shared/back-to-top";
import { UtmTracker } from "@/hooks/use-utm";

export const metadata: Metadata = {
  title: {
    default: "Zapsters Academy — Learn the technology. Build the capability. Prove the skill.",
    template: "%s · Zapsters Academy",
  },
  description:
    "Zapsters Academy is an enterprise-grade technology learning ecosystem featuring structured role-based pathways, hands-on sandboxes, a deterministic code judge, and verifiable skill credentials.",
  keywords: [
    "Zapsters Academy",
    "technology learning platform",
    "cybersecurity labs",
    "cloud engineering",
    "coding judge",
    "learning paths",
    "verifiable credentials",
  ],
  robots: { index: true, follow: true },
  metadataBase: getSiteUrl(),
  openGraph: {
    type: "website",
    siteName: "Zapsters Academy",
    title: "Zapsters Academy — Learn. Build. Prove.",
    description:
      "Learn the technology. Build the capability. Prove the skill through structured pathways, hands-on labs, and verifiable assessments.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Zapsters Academy — Learn. Build. Prove.",
    description:
      "Learn the technology. Build the capability. Prove the skill through structured pathways, hands-on labs, and verifiable assessments.",
  },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "32x32" },
      { url: "/icons/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/icons/favicon-32x32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: [
      {
        url: "/icons/apple-touch-icon-180x180.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#edf0f2",
};


export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`h-full ${fontHeading.variable} ${fontBody.variable}`}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        {process.env.NODE_ENV === "development" && (
          <Script
            src="https://unpkg.com/react-scan/dist/auto.global.js"
            strategy="afterInteractive"
            crossOrigin="anonymous"
          />
        )}
      </head>

      <body className="min-h-full">
        <ThemeManager />
        <LiveRegionProvider>
          <MotionProvider>
            <QueryProvider>
              <DemoPreferencesProvider>
                <DemoAnalyticsProvider>
                  <SessionProvider>
                    <PreferencesProvider>{children}</PreferencesProvider>
                  </SessionProvider>
                </DemoAnalyticsProvider>
              </DemoPreferencesProvider>
            </QueryProvider>
            <AnalyticsInit />
            <Toaster />
            <CookieBanner />
            <BackToTop />
            <Suspense fallback={null}>
              <UtmTracker />
            </Suspense>
          </MotionProvider>
        </LiveRegionProvider>
        <ServiceWorkerProvider />
      </body>
    </html>
  );
}
