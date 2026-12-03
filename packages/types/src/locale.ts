/**
 * Interface languages (RFC-0006). The active locale is a preference, never inferred from
 * location. Each app registers how to read it (`setLocaleResolver`): the website reads it from
 * the request on the server and from the page in the browser; everything else stays English.
 *
 * Translations are registered per locale as message trees (`registerTranslations`) and read
 * through `localized()`, which returns the English object wrapped so every string resolves to
 * the active locale at the moment it is read, falling back to English per string.
 */

export const LOCALES = ["en", "es", "pt", "de", "it"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

/** Each language in its own name, as shown in the language picker. */
export const LOCALE_NAMES: Readonly<Record<Locale, string>> = {
  en: "English",
  es: "Español",
  pt: "Português",
  de: "Deutsch",
  it: "Italiano",
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/**
 * Best supported match for an Accept-Language header ("de-CH,de;q=0.9,en;q=0.8" → "de"), or
 * the default when nothing matches.
 */
export function matchLocale(acceptLanguage: string | null | undefined): Locale {
  if (!acceptLanguage) return DEFAULT_LOCALE;
  const ranked = acceptLanguage
    .split(",")
    .map((part) => {
      const [tag = "", ...params] = part.trim().split(";");
      const q = params.find((p) => p.trim().startsWith("q="));
      return {
        base: tag.trim().toLowerCase().split("-")[0] ?? "",
        q: q ? Number(q.split("=")[1]) : 1,
      };
    })
    .filter((entry) => entry.base && Number.isFinite(entry.q) && entry.q > 0)
    .sort((a, b) => b.q - a.q);
  return ranked.map((entry) => entry.base).find(isLocale) ?? DEFAULT_LOCALE;
}

let resolver: () => Locale = () => DEFAULT_LOCALE;

/** Sets how the active locale is read (once per runtime: server, server rendering, browser). */
export function setLocaleResolver(read: () => Locale): void {
  resolver = read;
}

export function currentLocale(): Locale {
  try {
    const locale = resolver();
    return isLocale(locale) ? locale : DEFAULT_LOCALE;
  } catch {
    return DEFAULT_LOCALE;
  }
}

type Tree = Readonly<Record<string, unknown>>;

const registry: Partial<Record<Locale, Record<string, unknown>>> = {};

/** Adds (or replaces) message trees for a locale, e.g. `{ copy: catalog }`. */
export function registerTranslations(locale: Locale, trees: Tree): void {
  if (locale === DEFAULT_LOCALE) return;
  registry[locale] = { ...registry[locale], ...trees };
}

export function hasTranslations(locale: Locale): boolean {
  return locale === DEFAULT_LOCALE || registry[locale] !== undefined;
}

function lookup(path: readonly string[]): unknown {
  const locale = currentLocale();
  if (locale === DEFAULT_LOCALE) return undefined;
  let node: unknown = registry[locale];
  for (const key of path) {
    if (node === null || typeof node !== "object") return undefined;
    node = (node as Tree)[key];
  }
  return node;
}

const proxies = new Map<string, unknown>();

function wrap<T extends object>(english: T, path: readonly string[]): T {
  const id = path.join("\u0000");
  const cached = proxies.get(id);
  if (cached) return cached as T;
  const proxy = new Proxy(english, {
    get(target, key, receiver) {
      if (typeof key === "symbol") return Reflect.get(target, key, receiver) as unknown;
      const value: unknown = Reflect.get(target, key, receiver);
      if (typeof value === "string") {
        const translated = lookup([...path, key]);
        return typeof translated === "string" && translated !== "" ? translated : value;
      }
      if (value !== null && typeof value === "object") return wrap(value, [...path, key]);
      return value;
    },
  });
  proxies.set(id, proxy);
  return proxy;
}

/**
 * The English tree at `path`, read in the active locale. Strings missing from a translation
 * fall back to English one by one, so a partial translation never shows a blank.
 */
export function localized<T extends object>(path: readonly string[], english: T): T {
  if (path.length > 1) {
    let node = englishTrees;
    for (const key of path.slice(0, -1)) {
      node[key] ??= {};
      node = node[key] as Record<string, unknown>;
    }
    node[path[path.length - 1] ?? ""] = english;
  }
  return wrap(english, path);
}

const englishTrees: Record<string, unknown> = {};

/**
 * The English text wrapped by `localized()` outside the copy catalog (domain labels, error
 * messages), by path. The copy catalog mirrors it so translators see one file per language.
 */
export function registeredEnglish(): Readonly<Record<string, unknown>> {
  return englishTrees;
}

/** BCP 47 tag for Intl formatting in the active locale. */
export function intlLocale(): string {
  return currentLocale();
}

/** Fills "{name}" placeholders (the copy package's `fill`, without its strictness). */
export function fillTemplate(
  template: string,
  values: Readonly<Record<string, string | number>>,
): string {
  return template.replace(/\{([a-zA-Z][a-zA-Z0-9]*)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}
