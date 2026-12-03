import "./globals.css";

import type { Metadata, Viewport } from "next";
import { DM_Sans, Manrope } from "next/font/google";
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
 * Typefaces from the Figma Make design: DM Sans for text, Manrope for headings and the logo.
 * Self-hosted by Next.js, so pages make no request to Google at runtime.
 */
const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-body", display: "swap" });
const manrope = Manrope({ subsets: ["latin"], variable: "--font-display", display: "swap" });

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
      className={`${dmSans.variable} ${manrope.variable}`}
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
