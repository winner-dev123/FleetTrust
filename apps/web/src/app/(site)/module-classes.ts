/**
 * Typed access to a CSS module's class names: `const ui = moduleClasses(uiModule)` then
 * `ui("wrap")`. Several names join with spaces; a missing name gives an empty string.
 */
export function moduleClasses(
  module: Readonly<Record<string, string>>,
): (...names: string[]) => string {
  return (...names) =>
    names
      .map((name) => module[name] ?? "")
      .filter(Boolean)
      .join(" ");
}
