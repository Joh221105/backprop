/**
 * WCAG AA contrast for both themes, computed from the colour tokens in
 * src/web/styles.css: 4.5:1 for text, 3:1 for meaningful graphics (status
 * dots, rings, focus outline).
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(resolve(import.meta.dirname, "../../src/web/styles.css"), "utf8");

/** Read the custom properties declared in the first block whose selector matches. */
function tokens(selector: string): Record<string, string> {
  const start = css.indexOf(selector);
  if (start < 0) throw new Error(`No ${selector} block in styles.css`);
  const body = css.slice(css.indexOf("{", start) + 1, css.indexOf("}", start));
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1]!, m[2]!]));
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

const THEMES = {
  light: tokens(":root {"),
  dark: tokens(':root[data-theme="dark"]'),
};

/** [foreground, background] pairs used for text. */
const TEXT_PAIRS: Array<[string, string]> = [
  ["text", "bg"], ["text", "surface"], ["text", "surface-2"],
  ["muted", "bg"], ["muted", "surface"],
  ["accent", "bg"], ["accent", "surface"], ["accent", "accent-soft"],
  ["accent-text", "accent"],
  ["good", "surface"], ["good", "good-soft"],
  ["bad", "surface"], ["bad", "bad-soft"],
  ["text", "warn-soft"], ["text", "info-soft"], ["text", "accent-soft"], ["text", "good-soft"], ["text", "bad-soft"],
  ["bg", "text"], // tooltip: page background colour on text colour
];

/** Pairs used for graphics that carry meaning. */
const GRAPHIC_PAIRS: Array<[string, string]> = [
  ["status-new", "surface"], ["status-learning", "surface"], ["status-review", "surface"], ["status-mastered", "surface"],
  ["focus", "bg"], ["focus", "surface"],
];

describe.each(Object.entries(THEMES))("%s theme", (_name, t) => {
  it.each(TEXT_PAIRS)("text %s on %s is at least 4.5:1", (fg, bg) => {
    expect(t[fg], `missing --${fg}`).toBeDefined();
    expect(contrast(t[fg]!, t[bg]!)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(GRAPHIC_PAIRS)("graphic %s on %s is at least 3:1", (fg, bg) => {
    expect(contrast(t[fg]!, t[bg]!)).toBeGreaterThanOrEqual(3);
  });
});

it("the dark tokens under prefers-color-scheme match the explicit dark theme", () => {
  expect(tokens(':root:not([data-theme="light"])')).toEqual(THEMES.dark);
});
