"use client";

import { type Messages, registerCatalog } from "@fleettrust/copy";
import { DEFAULT_LOCALE, type Locale, setLocaleResolver } from "@fleettrust/types";
import { createContext, type ReactNode, use } from "react";

const LocaleContext = createContext<Locale>(DEFAULT_LOCALE);

/*
 * Client Components read the language from here. While rendering on the server the context is
 * used (each request renders its own tree); in the browser, one person, one language, so a
 * module value set before the tree renders also covers event handlers and effects.
 */
let browserLocale: Locale = DEFAULT_LOCALE;
const inBrowser = typeof window !== "undefined";

/** Set while rendering so the first browser render already uses the page's language. */
function rememberBrowserLocale(locale: Locale): void {
  if (inBrowser) browserLocale = locale;
}

function useRenderLocale(): Locale {
  return use(LocaleContext);
}

setLocaleResolver(inBrowser ? () => browserLocale : useRenderLocale);

/** Makes the page's language (and its catalog, sent once with the first page) available. */
export function LocaleProvider({
  locale,
  messages,
  children,
}: {
  locale: Locale;
  messages: Messages | null;
  children: ReactNode;
}) {
  if (messages) registerCatalog(locale, messages);
  rememberBrowserLocale(locale);
  return <LocaleContext value={locale}>{children}</LocaleContext>;
}

export function useLocale(): Locale {
  return use(LocaleContext);
}
