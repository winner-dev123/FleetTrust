"use client";

import { copy } from "@fleettrust/copy";
import { useId, useRef, useState, useSyncExternalStore } from "react";

import { PANEL_SIDE_STORAGE_KEY, THEME_STORAGE_KEY } from "@/lib/theme-boot";

import { Icon, type IconName } from "./icon";
import { LanguageOptions } from "./language-picker";

type ThemeChoice = "light" | "dark" | "system";
type Side = "left" | "right";

const CHANGE_EVENT = "fleettrust-display-change";
const DARK_QUERY = "(prefers-color-scheme: dark)";

function readTheme(): ThemeChoice {
  const chosen = document.documentElement.dataset["theme"];
  return chosen === "dark" || chosen === "light" ? chosen : "system";
}

function readSide(): Side {
  try {
    return window.localStorage.getItem(PANEL_SIDE_STORAGE_KEY) === "left" ? "left" : "right";
  } catch {
    return "right";
  }
}

function subscribe(onChange: () => void): () => void {
  const media = window.matchMedia(DARK_QUERY);
  media.addEventListener("change", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    media.removeEventListener("change", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function save(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Private mode or storage disabled: the setting still applies to this page view.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function applyTheme(choice: ThemeChoice) {
  if (choice === "system") delete document.documentElement.dataset["theme"];
  else document.documentElement.dataset["theme"] = choice;
  save(THEME_STORAGE_KEY, choice === "system" ? null : choice);
}

const t = copy.web.site;

/**
 * Display settings: a tab tucked against the edge of the screen (on the side the panel opens
 * from) slides out on hover or keyboard focus and opens a side panel (a modal <dialog>, so focus stays
 * inside, Escape closes it and focus returns to the button). The panel offers the theme (light,
 * dark or the device setting), the interface language and which side it opens on. Choices stay
 * in this browser only.
 */
export function DisplaySettings() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const panelId = useId();
  const theme = useSyncExternalStore<ThemeChoice | null>(subscribe, readTheme, () => null);
  const side = useSyncExternalStore<Side>(subscribe, readSide, () => "right");

  const themes: readonly [ThemeChoice, string, IconName][] = [
    ["light", t.themeLight, "sun"],
    ["dark", t.themeDark, "moon"],
    ["system", t.themeSystem, "monitor"],
  ];
  const sides: readonly [Side, string][] = [
    ["left", t.sideLeft],
    ["right", t.sideRight],
  ];

  return (
    <>
      <button
        type="button"
        className={`settings-tab settings-tab--${side}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={t.displaySettings}
        title={t.displaySettings}
        onClick={() => {
          if (open) {
            dialog.current?.close();
          } else {
            dialog.current?.showModal();
            setOpen(true);
          }
        }}
      >
        <span className="settings-tab__grip" aria-hidden="true" />
        <Icon name="sliders" size={18} />
      </button>
      <dialog
        ref={dialog}
        id={panelId}
        className={`settings-drawer settings-drawer--${side}`}
        aria-labelledby={titleId}
        onClose={() => {
          setOpen(false);
        }}
        // A click on the backdrop (outside the panel) closes it.
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <div className="settings-drawer__panel">
          <div className="settings-drawer__head">
            <h2 id={titleId}>{t.displaySettings}</h2>
            <button
              type="button"
              className="settings-drawer__close"
              aria-label={t.closeSettings}
              onClick={() => dialog.current?.close()}
            >
              ✕
            </button>
          </div>

          <fieldset className="settings-group">
            <legend>{t.theme}</legend>
            <div className="settings-options settings-options--3">
              {themes.map(([value, label, icon]) => (
                <label key={value} className="settings-option">
                  <input
                    type="radio"
                    name="display-theme"
                    value={value}
                    checked={theme === value}
                    onChange={() => {
                      applyTheme(value);
                    }}
                  />
                  <Icon name={icon} size={20} />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <LanguageOptions />

          <fieldset className="settings-group">
            <legend>{t.panelSide}</legend>
            <div className="settings-options settings-options--2">
              {sides.map(([value, label]) => (
                <label key={value} className="settings-option">
                  <input
                    type="radio"
                    name="display-side"
                    value={value}
                    checked={side === value}
                    onChange={() => {
                      save(PANEL_SIDE_STORAGE_KEY, value);
                    }}
                  />
                  <span className={`settings-side settings-side--${value}`} aria-hidden="true" />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <p className="settings-drawer__note">{t.settingsSaved}</p>
        </div>
      </dialog>
    </>
  );
}
