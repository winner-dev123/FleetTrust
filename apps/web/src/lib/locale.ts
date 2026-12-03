import type { Locale } from "@fleettrust/types";

/** Cookie holding the chosen interface language, read by the server to render that language. */
export const LOCALE_COOKIE = "fleettrust-locale";

/** Saves the choice for a year (the page then reloads to render in it). */
export function saveLocaleChoice(locale: Locale): void {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${LOCALE_COOKIE}=${locale}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
}
