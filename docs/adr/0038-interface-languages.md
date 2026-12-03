# ADR-0038: Interface languages on the website (English, Spanish, Portuguese, German, Italian)

- Status: Accepted
- Date: 2026-12-03
- Supersedes, for the website: the "specification only" status of [RFC-0006](../rfcs/0006-multilingual.md) under [ADR-0011](0011-future-modules-spec-only.md)

## Context

The owner asked for a language selector on the platform, with Spanish, Portuguese, German and Italian next to English, and chose to have every text translated in one go, including the legal documents, the privacy notice and the emergency wording. RFC-0006 had prepared for this: all website text was already in the `@fleettrust/copy` catalog.

RFC-0006 principle 2 asked for professional, legally reviewed translations of safety and legal texts. The owner decided to ship machine-quality translations of everything now. This ADR records that decision and its risk (see "Consequences").

## Decision

- **Languages:** `en` (default), `es`, `pt`, `de`, `it` (`LOCALES` in `@fleettrust/types`).
- **Choice:** a "Language" section in the display settings panel and a language menu in the footer. The choice is a cookie (`fleettrust-locale`, one year). Without it, the site is in English: the browser's language and the location are not used, so English stays the default until someone picks another language (owner's decision, 2026-12-03).
- **Rendering:** the server reads the cookie, so pages arrive in the chosen language with no flash and no hydration mismatch. `<html lang>` follows it. Changing language reloads the page.
- **Catalogs:** one file set per language in `packages/copy/src/locales/<lang>/`, typed against the English catalog. Tests check that each has the same keys and placeholders, no blank strings, and is actually translated.
- **Reading text:** `copy` (and the domain labels in `@fleettrust/types` and the SDK error messages) are wrapped by `localized()`. Every string resolves to the active language when it is read, and falls back to English one string at a time.
- **Active language per runtime:** Server Components use a per-request React `cache` slot set by `serverLocale()`. Client Components read a context while rendering on the server and a module value in the browser. The browser receives only the active catalog, once, with the first page.
- **Legal documents:** whole documents per language (`content/<lang>.tsx` next to each legal page).
- **No i18n framework:** the repository guard still blocks them; the mechanism above is about 150 lines.

## Consequences

- **Risk accepted by the owner:** translations, including the terms, privacy notice and emergency guidance, have not been reviewed by native speakers or lawyers. The English text stays the reference. Before a public launch in a market, a native-speaker and legal review of that language is still recommended (RFC-0006 migration step 4).
- Every page reads a cookie, so pages render per request rather than statically.
- Text produced by the API (for example incident category labels in responses, emails, push notifications) is still English. The mobile app is still English.
- New catalog keys must be added to every language, or the tests fail.

## Alternatives considered

- **Locale in the URL (`/de/...`):** better for search engines, but every route and link would move under `app/[lang]`. Can be added later on top of this mechanism.
- **Client-only switching after load:** a flash of English on every page load, and Server Component text would stay English.
- **An i18n library (next-intl, i18next):** blocked by the repository guard, and not needed for the current catalog shape.
