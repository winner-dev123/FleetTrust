import { describe, expect, it } from "vitest";

import { en } from "./en.js";
import { CATALOGS } from "./locales/index.js";

/** Every string in a catalog with its dotted key. */
function leaves(node: unknown, prefix = ""): [string, string][] {
  if (typeof node === "string") return [[prefix, node]];
  if (node && typeof node === "object") {
    return Object.entries(node).flatMap(([key, value]) =>
      leaves(value, prefix ? `${prefix}.${key}` : key),
    );
  }
  return [];
}

const placeholders = (text: string) =>
  [...text.matchAll(/\{[a-zA-Z][a-zA-Z0-9]*\}/g)].map((m) => m[0]).sort();

const english = new Map(leaves(en));

/** Strings that read the same in every language (names, codes, symbols). */
const SAME_EVERYWHERE = /^(?:FleetTrust|Fleet|Trust|OK|[\d\s/·.:+()–-]+|\{[a-zA-Z]+\}|[A-Z]{2,5})$/;

describe.each(Object.entries(CATALOGS))("%s catalog", (locale, catalog) => {
  const entries = leaves(catalog);

  it("has exactly the English keys", () => {
    expect(entries.map(([key]) => key).sort()).toEqual([...english.keys()].sort());
  });

  it("keeps every {placeholder} of the English text", () => {
    const bad = entries.filter(
      ([key, text]) => placeholders(text).join() !== placeholders(english.get(key) ?? "").join(),
    );
    expect(bad).toEqual([]);
  });

  it("has no empty, padded or double-spaced messages", () => {
    const bad = entries.filter(
      ([, text]) => text === "" || text !== text.trim() || text.includes("  "),
    );
    expect(bad).toEqual([]);
  });

  it("is translated (not left in English)", () => {
    const untranslated = entries.filter(
      ([key, text]) => text === english.get(key) && !SAME_EVERYWHERE.test(text) && text.length > 3,
    );
    // A few words are the same in both languages ("Online", "Chat"); anything more is a gap.
    expect(
      untranslated.length,
      `${locale}: ${untranslated
        .slice(0, 20)
        .map(([k]) => k)
        .join(", ")}`,
    ).toBeLessThan(entries.length * 0.04);
  });
});
