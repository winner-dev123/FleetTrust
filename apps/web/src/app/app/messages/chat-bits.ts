import { formatDate, intlLocale } from "@fleettrust/types";

/** Up to two initials for an avatar disc: "Acme Garage" → "AG". */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/u).filter(Boolean);
  const letters = (words.length > 1 ? [words[0], words.at(-1)] : words.slice(0, 1))
    .map((word) => Array.from(word ?? "")[0] ?? "")
    .join("");
  return letters.toUpperCase() || "?";
}

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** The time for today, otherwise the date ("9:41", "14 May 2026"). */
export function shortWhen(iso: string, now = new Date()): string {
  const date = new Date(iso);
  return sameDay(date, now)
    ? new Intl.DateTimeFormat(intlLocale(), { timeStyle: "short" }).format(date)
    : formatDate(iso);
}

/** Just the time of day, under a chat bubble. */
export function timeOfDay(iso: string): string {
  return new Intl.DateTimeFormat(intlLocale(), { timeStyle: "short" }).format(new Date(iso));
}

/** A day key for grouping messages under a date divider. */
export function dayKey(iso: string): string {
  const date = new Date(iso);
  return `${String(date.getFullYear())}-${String(date.getMonth())}-${String(date.getDate())}`;
}
