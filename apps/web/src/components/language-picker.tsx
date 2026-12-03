"use client";

import { copy, fill } from "@fleettrust/copy";
import { type Locale, LOCALE_NAMES, LOCALES } from "@fleettrust/types";
import { useEffect, useId, useRef, useState } from "react";

import { saveLocaleChoice } from "@/lib/locale";

import { Icon } from "./icon";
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

/**
 * The footer language menu: a button showing the current language that opens a list above it
 * (the footer sits at the bottom of the page). Escape or a click outside closes it and returns
 * focus to the button; each language is named in itself, with its `lang`.
 */
export function LanguageMenu() {
  const active = useLocale();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const labelId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    // Focus the current language so arrow-free keyboard use (Tab) starts there.
    root.current?.querySelector<HTMLButtonElement>('[aria-current="true"]')?.focus();
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="lang-menu" ref={root}>
      <span id={labelId} className="lang-menu__label">
        {copy.web.site.footerLanguage}
      </span>
      <button
        ref={button}
        type="button"
        className="lang-menu__button"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={fill(copy.web.site.languageCurrent, { language: LOCALE_NAMES[active] })}
        onClick={() => {
          setOpen((value) => !value);
        }}
      >
        <Icon name="globe" size={18} />
        <span lang={active}>{LOCALE_NAMES[active]}</span>
        <span className="lang-menu__chevron" aria-hidden="true">
          <Icon name="chevron" size={16} />
        </span>
      </button>
      <ul id={listId} className="lang-menu__list" aria-labelledby={labelId} hidden={!open}>
        {LOCALES.map((locale) => (
          <li key={locale}>
            <button
              type="button"
              className="lang-menu__option"
              lang={locale}
              aria-current={locale === active ? "true" : undefined}
              onClick={() => {
                setOpen(false);
                if (locale !== active) choose(locale);
              }}
            >
              <span className="lang-menu__code" aria-hidden="true">
                {locale.toUpperCase()}
              </span>
              <span>{LOCALE_NAMES[locale]}</span>
              {locale === active ? (
                <span className="lang-menu__check" aria-hidden="true">
                  <Icon name="check" size={16} />
                </span>
              ) : null}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
