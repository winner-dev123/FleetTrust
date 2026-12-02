/** localStorage key for the visitor's light/dark choice (components/display-settings.tsx). */
export const THEME_STORAGE_KEY = "fleettrust-theme";

/** localStorage key for the side the display settings panel opens on. */
export const PANEL_SIDE_STORAGE_KEY = "fleettrust-panel-side";

/**
 * Runs in <head> before the first paint: applies a saved theme so the page never flashes the
 * other one. Without a saved choice the device setting (prefers-color-scheme) decides.
 */
export const THEME_BOOT_SCRIPT = `try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t==="dark"||t==="light")document.documentElement.dataset.theme=t}catch(e){}`;
