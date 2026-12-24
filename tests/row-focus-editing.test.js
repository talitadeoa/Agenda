import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

function load(relativePath) {
  return readFileSync(path.resolve(process.cwd(), relativePath), "utf8");
}

function compact(value) {
  return value.replace(/\s+/g, " ").trim();
}

function ruleBodies(css, selector) {
  const pattern = new RegExp(
    `${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`,
    "g",
  );
  return [...css.matchAll(pattern)].map((match) => compact(match[1]));
}

function ruleBody(css, selector, { containing } = {}) {
  const bodies = ruleBodies(css, selector);
  const match = containing
    ? bodies.find((body) => body.includes(containing))
    : bodies[0];
  assert.notEqual(match, undefined, `Regra ausente: ${selector}`);
  return match;
}

/**
 * Linha em edição (tarefa/nota, pendência, rotina) tem apenas destaque visual.
 * O contrato evita que margem/padding voltem a mudar no foco e a linha
 * "expanda" ao editar.
 */
test("token de destaque da linha existe sem crescimento por lado", () => {
  const css = compact(load("app/styles/themes.css"));

  assert.equal(css.includes("--row-focus-radius: 10px;"), true);
  assert.equal(css.includes("--row-focus-bleed"), false);
});

test("nota/tarefa destaca no foco sem alterar margem ou padding", () => {
  const css = load("app/styles/components.css");
  const focused = ruleBody(css, ".note-block:focus-within");

  assert.equal(focused.includes("margin"), false);
  assert.equal(focused.includes("padding"), false);
  assert.match(focused, /border-radius:\s*var\(--row-focus-radius\);/);
  assert.match(focused, /background:\s*var\(--color-theme-surface-muted\);/);
  assert.match(focused, /box-shadow:/);
});

test("pendência destaca no foco sem crescer e mantém o respiro do botão", () => {
  const css = load("app/styles/components.css");
  const focused = ruleBody(css, ".backlog-item:focus-within", {
    containing: "border-color",
  });

  assert.equal(focused.includes("margin"), false);
  assert.equal(focused.includes("padding"), false);
  assert.match(focused, /border-color:\s*var\(--color-theme-accent-primary\);/);
  assert.match(focused, /box-shadow:/);
});

test("rotinas destacam no foco sem alterar margem ou padding", () => {
  const css = load("app/styles/components.css");

  for (const selector of [
    ".routine-row:focus-within",
    ".routine-subtask:focus-within",
  ]) {
    const focused = ruleBody(css, selector);
    assert.equal(focused.includes("margin"), false, selector);
    assert.equal(focused.includes("padding"), false, selector);
  }
});

test("destaque respeita prefers-reduced-motion", () => {
  const components = compact(load("app/styles/components.css"));

  assert.equal(
    components.includes(
      "@media (prefers-reduced-motion: reduce) { .note-block:focus-within, .backlog-item:focus-within { transition: none; } }",
    ),
    true,
  );
});

test("swipe mobile não precisa soltar o recorte da linha em edição", () => {
  const css = compact(load("app/styles/mobile.css"));

  assert.equal(
    css.includes(
      ".notes-container-mobile .swipe-to-delete-row:has(.note-block:focus-within)",
    ),
    false,
  );
});
