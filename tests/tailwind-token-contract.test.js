import test from "node:test";
import assert from "node:assert/strict";

import tailwindConfig from "../config/styles/tailwind.config.ts";

test("tailwind theme colors rely on CSS variable tokens", () => {
  const colors = tailwindConfig?.theme?.extend?.colors ?? {};
  const themeTokens = colors.theme ?? {};

  assert.equal(Object.hasOwn(colors, "theme"), true);
  assert.equal(Object.hasOwn(colors, "dark"), false);
  assert.equal(Object.hasOwn(colors, "light"), false);
  assert.equal(Object.hasOwn(colors, "sunrise"), false);
  assert.equal(Object.hasOwn(colors, "frost"), false);
  assert.equal(Object.hasOwn(colors, "crystal"), false);

  const tokenEntries = Object.entries(themeTokens);
  assert.equal(tokenEntries.length > 0, true);
  for (const [name, value] of tokenEntries) {
    assert.equal(
      typeof value === "string" && value.startsWith("var(--color-theme-"),
      true,
      `Token ${name} must map to CSS var, received: ${String(value)}`,
    );
  }
});
