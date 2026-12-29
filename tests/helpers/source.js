import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export function read(relativePath) {
  return readFileSync(resolve(process.cwd(), relativePath), "utf8");
}

export function compactCss(value) {
  return value.replace(/\s+/g, " ").trim();
}

export function ruleBodies(css, selector) {
  const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`${escapedSelector}\\s*\\{([^}]*)\\}`, "g");
  return [...css.matchAll(pattern)].map((match) => compactCss(match[1]));
}

export function ruleBody(css, selector, { containing } = {}) {
  const bodies = ruleBodies(css, selector);
  const match = containing
    ? bodies.find((body) => body.includes(containing))
    : bodies[0];
  assert.notEqual(match, undefined, `Regra ausente: ${selector}`);
  return match;
}
