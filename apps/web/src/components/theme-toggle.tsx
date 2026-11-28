"use client";

import { copy } from "@fleettrust/copy";
import { useSyncExternalStore } from "react";

import { THEME_STORAGE_KEY } from "@/lib/theme-boot";

import { Icon } from "./icon";

type Theme = "light" | "dark";

const THEME_EVENT = "fleettrust-theme-change";
const DARK_QUERY = "(prefers-color-scheme: dark)";

/** The visitor's choice (`data-theme` on <html>), else the device setting. */
function currentTheme(): Theme {
  const chosen = document.documentElement.dataset["theme"];
  if (chosen === "dark" || chosen === "light") return chosen;
  return window.matchMedia(DARK_QUERY).matches ? "dark" : "light";
}

function subscribe(onChange: () => void): () => void {
  const media = window.matchMedia(DARK_QUERY);
  media.addEventListener("change", onChange);
  window.addEventListener(THEME_EVENT, onChange);
  return () => {
    media.removeEventListener("change", onChange);
    window.removeEventListener(THEME_EVENT, onChange);
  };
}

/**
 * Light/dark switch. The choice is kept in this browser only (localStorage, no account data),
 * applied through `data-theme` on <html> (theme.ts, globals.css) and announced as a pressed or
 * unpressed button. Unknown on the server, so the first render shows the moon without a state.
 */
export function ThemeToggle() {
  const theme = useSyncExternalStore<Theme | null>(subscribe, currentTheme, () => null);
  const dark = theme === "dark";

  return (
    <button
      type="button"
      className="theme-toggle"
      aria-pressed={theme === null ? undefined : dark}
      aria-label={copy.web.site.darkMode}
      title={copy.web.site.darkMode}
      onClick={() => {
        const next: Theme = dark ? "light" : "dark";
        document.documentElement.dataset["theme"] = next;
        try {
          window.localStorage.setItem(THEME_STORAGE_KEY, next);
        } catch {
          // Private mode or storage disabled: the switch still works for this page view.
        }
        window.dispatchEvent(new Event(THEME_EVENT));
      }}
    >
      <Icon name={dark ? "sun" : "moon"} size={18} />
    </button>
  );
}
