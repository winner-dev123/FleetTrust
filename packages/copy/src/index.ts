import { DEFAULT_LOCALE, type Locale, localized, registerTranslations } from "@fleettrust/types";

import { type Catalog, en, type Messages } from "./en.js";

export { type Catalog, en, type Messages } from "./en.js";
export { fill, plural } from "./fill.js";

/**
 * The product text in the active interface language (RFC-0006). Reads resolve when they happen,
 * so `const t = copy.web.home` at module level still follows the language; missing strings
 * fall back to English. Other languages are registered with `registerCatalog` (their catalogs
 * live in `@fleettrust/copy/locales`, loaded only where needed).
 */
export const copy: Catalog = localized(["copy"], en);

/** Makes a language available to `copy` (and to the labels and errors it carries). */
export function registerCatalog(locale: Locale, messages: Messages): void {
  if (locale === DEFAULT_LOCALE) return;
  registerTranslations(locale, { copy: messages });
}
