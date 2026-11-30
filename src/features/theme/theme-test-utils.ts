import { expect } from "vite-plus/test";

import { THEME_COLORS } from "./theme-core";
import { themeInitializationScript } from "./theme-script";
import type { ResolvedTheme } from "./useTheme";

const inlineThemeScript = themeInitializationScript;

if (!inlineThemeScript) {
  throw new Error("Inline theme script was not found");
}

export function resetThemeDom(): void {
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.style.colorScheme = "";
  document.head.innerHTML = `<meta name="theme-color" content="${THEME_COLORS.dark}" />`;
}

export function runInlineThemeScript(): void {
  // oxlint-disable-next-line typescript/no-implied-eval -- test-only execution of the shipped prepaint script
  new Function(inlineThemeScript)();
}

export function expectTheme(theme: ResolvedTheme): void {
  expect(document.documentElement.dataset.theme).toBe(theme);
  expect(document.documentElement.style.colorScheme).toBe(theme);
  expect(
    document.querySelector('meta[name="theme-color"]')?.getAttribute("content"),
  ).toBe(THEME_COLORS[theme]);
}
