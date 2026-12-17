import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function read(relativePath) {
  return readFileSync(resolve(process.cwd(), relativePath), "utf8");
}

test("sol e luzes da arte da saudação usam o amarelo fixo do tema", () => {
  const css = read("app/styles/painel.css");

  for (const className of [
    "panel-greeting-art-sun",
    "panel-greeting-art-halo",
    "panel-greeting-art-halo-soft",
  ]) {
    assert.match(
      css,
      new RegExp(`\\.${className}\\s*\\{[^}]*fill:\\s*var\\(--color-theme-sun\\)`),
      `luz do sol sem amarelo fixo em .${className}`,
    );
  }

  for (const className of [
    "panel-greeting-art-ring",
    "panel-greeting-art-ring--outer",
  ]) {
    assert.match(
      css,
      new RegExp(`\\.${className}\\s*\\{[^}]*stroke:\\s*var\\(--color-theme-sun\\)`),
      `anel de luz sem amarelo fixo em .${className}`,
    );
  }
});
