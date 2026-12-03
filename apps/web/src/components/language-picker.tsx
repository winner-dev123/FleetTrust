"use client";

import { copy } from "@fleettrust/copy";
import { type Locale, LOCALE_NAMES, LOCALES } from "@fleettrust/types";
import { useId } from "react";

import { saveLocaleChoice } from "@/lib/locale";

import { useLocale } from "./locale-provider";

function choose(locale: Locale) {
  saveLocaleChoice(locale);
  // The server renders the chosen language, so the page reloads in it.
  window.location.reload();
}

/**
 * Language choice as radio cards (in the display settings panel). Each language is named in
 * itself and marked with its `lang`, so screen readers pronounce it correctly (WCAG 3.1.2).
 */
export function LanguageOptions() {
  const active = useLocale();
  return (
    <fieldset className="settings-group">
      <legend>{copy.web.site.language}</legend>
      <div className="settings-options settings-options--languages">
        {LOCALES.map((locale) => (
          <label key={locale} className="settings-option settings-option--language" lang={locale}>
            <input
              type="radio"
              name="display-language"
              value={locale}
              checked={active === locale}
              onChange={() => {
                choose(locale);
              }}
            />
            <span className="settings-option__code" aria-hidden="true">
              {locale.toUpperCase()}
            </span>
            <span>{LOCALE_NAMES[locale]}</span>
          </label>
        ))}
      </div>
      <p className="settings-drawer__note">{copy.web.site.languageNote}</p>
    </fieldset>
  );
}

/** A compact language menu for the footer. */
export function LanguageSelect() {
  const active = useLocale();
  const id = useId();
  return (
    <div className="language-select">
      <label htmlFor={id}>{copy.web.site.footerLanguage}</label>
      <select
        id={id}
        value={active}
        onChange={(event) => {
          choose(event.target.value as Locale);
        }}
      >
        {LOCALES.map((locale) => (
          <option key={locale} value={locale} lang={locale}>
            {LOCALE_NAMES[locale]}
          </option>
        ))}
      </select>
    </div>
  );
}
