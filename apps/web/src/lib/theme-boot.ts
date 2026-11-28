/** localStorage key for the visitor's light/dark choice (components/theme-toggle.tsx). */
export const THEME_STORAGE_KEY = "fleettrust-theme";

/**
 * Runs in <head> before the first paint: applies a saved choice so the page never flashes the
 * other theme. Without a saved choice the device setting (prefers-color-scheme) decides.
 */
export const THEME_BOOT_SCRIPT = `try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t==="dark"||t==="light")document.documentElement.dataset.theme=t}catch(e){}`;
