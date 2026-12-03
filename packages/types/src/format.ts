/** Display helpers in the active interface language (RFC-0006); English by default. */

import { fillTemplate, intlLocale, localized } from "./locale.js";
import { enumWord } from "./words.js";

const PHRASES = localized(["copy", "labels", "format"], {
  priceOnRequest: "Price on request",
  usedNoLimit: "{used} used (no limit)",
  usedOfLimit: "{used} of {limit} used",
});

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat(intlLocale(), { dateStyle: "medium" }).format(new Date(iso));
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat(intlLocale(), { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(iso),
  );
}

/** "12.5 km" or "800 m". */
export function formatDistance(meters: number | null | undefined): string {
  if (meters === null || meters === undefined) return "";
  return meters < 1000 ? `${String(Math.round(meters))} m` : `${(meters / 1000).toFixed(1)} km`;
}

/** Indicative price, e.g. "ZAR 450" or "ZAR 450–900". Amounts arrive as decimal strings. */
export function formatPriceRange(
  currency: string | null | undefined,
  min: string | null | undefined,
  max: string | null | undefined,
): string {
  if (!currency || (!min && !max)) return PHRASES.priceOnRequest;
  const clean = (value: string) => value.replace(/\.00$/, "");
  if (min && max && min !== max) return `${currency} ${clean(min)}–${clean(max)}`;
  return `${currency} ${clean(min ?? max ?? "")}`;
}

/** "3 of 10 used", "5 used (no limit)". */
export function usageLabel(used: number, limit: number | null): string {
  return limit === null
    ? fillTemplate(PHRASES.usedNoLimit, { used })
    : fillTemplate(PHRASES.usedOfLimit, { used, limit });
}

/** An enum value as words ("due_soon" → "Due soon"), in the active language when known. */
export function titleCase(value: string): string {
  const word = enumWord(value);
  if (word !== undefined) return word;
  const spaced = value.replaceAll("_", " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}
