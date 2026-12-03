import { type Messages, registerCatalog } from "@fleettrust/copy";
import { CATALOGS } from "@fleettrust/copy/locales";
import { DEFAULT_LOCALE, isLocale, type Locale, setLocaleResolver } from "@fleettrust/types";
import { cookies } from "next/headers";
import { cache } from "react";

import { LOCALE_COOKIE } from "./locale";

/*
 * Server Components read the language from the request: the visitor's saved choice (cookie),
 * otherwise English. The browser's language is deliberately not used: English is the default
 * until someone picks another language (owner's decision, ADR-0038). React's `cache` gives each
 * request its own slot, so concurrent requests in different languages never mix.
 */
for (const [locale, messages] of Object.entries(CATALOGS)) {
  registerCatalog(locale as Locale, messages);
}

const requestLocale = cache((): { locale: Locale } => ({ locale: DEFAULT_LOCALE }));

setLocaleResolver(() => requestLocale().locale);

/**
 * The visitor's language for this request. Call it (and await it) at the top of a Server
 * Component or `generateMetadata` before reading `copy`; layouts and pages render in parallel,
 * so each one sets it for its own subtree.
 */
export async function serverLocale(): Promise<Locale> {
  const chosen = (await cookies()).get(LOCALE_COOKIE)?.value;
  const locale = isLocale(chosen) ? chosen : DEFAULT_LOCALE;
  requestLocale().locale = locale;
  return locale;
}

/** The catalog the browser needs for a language (English is already in the bundle). */
export function catalogFor(locale: Locale): Messages | null {
  return locale === "en" ? null : CATALOGS[locale];
}
