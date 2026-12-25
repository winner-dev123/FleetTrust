import "./globals.css";
import "./design.css";

import type { Metadata, Viewport } from "next";
import { Inter, Source_Serif_4 } from "next/font/google";
import type { ReactNode } from "react";

import { LocaleProvider } from "@/components/locale-provider";
import { Motion } from "@/components/motion";
import { catalogFor, serverLocale } from "@/lib/locale-server";
import { THEME_BOOT_SCRIPT } from "@/lib/theme-boot";
import { SkipLink } from "@/components/site-chrome";
import { FirebaseSessionProvider } from "@/lib/session";

import { themeCss } from "./theme";
import { copy } from "@fleettrust/copy";

/**
 * Typefaces: Inter for text and controls, Source Serif 4 (with optical sizing) for headings and
 * the wordmark. Self-hosted by Next.js, so pages make no request to Google at runtime.
 */
const inter = Inter({ subsets: ["latin", "latin-ext"], variable: "--font-body", display: "swap" });
const sourceSerif = Source_Serif_4({
  subsets: ["latin", "latin-ext"],
  axes: ["opsz"],
  variable: "--font-display",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  await serverLocale();
  return {
    title: { default: copy.web.site.brand, template: copy.web.site.titleTemplate },
    description: copy.web.site.description,
  };
}

/** Zoom stays enabled (WCAG 1.4.4): no maximum-scale or user-scalable=no. */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

/** The page renders in the visitor's language (RFC-0006); `lang` follows it for screen readers. */
export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const locale = await serverLocale();
  return (
    // suppressHydrationWarning: the boot script may set data-theme before React hydrates.
    <html
      lang={locale}
      className={`${inter.variable} ${sourceSerif.variable}`}
      suppressHydrationWarning
    >
      <head>
        <style>{themeCss}</style>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body>
        <LocaleProvider locale={locale} messages={catalogFor(locale)}>
          <SkipLink />
          <FirebaseSessionProvider>{children}</FirebaseSessionProvider>
          <Motion />
        </LocaleProvider>
      </body>
    </html>
  );
}
