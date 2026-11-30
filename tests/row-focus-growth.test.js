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
 * Linha em edição (tarefa/nota, pendência, meta) cresce sutilmente de cada lado.
 * O contrato evita regressão silenciosa: sem o crescimento, editar volta a ser
 * indistinguível de uma linha em repouso.
 */
test("tokens do crescimento por linha existem em themes.css", () => {
  const css = compact(load("app/styles/themes.css"));

  assert.equal(css.includes("--row-focus-bleed: 2px;"), true);
  assert.equal(css.includes("--row-focus-radius: 10px;"), true);
});

test("nota/tarefa cresce 2px por lado dentro do padding no foco", () => {
  const css = load("app/styles/components.css");
  const block = ruleBody(css, ".note-block");
  const focused = ruleBody(css, ".note-block:focus-within");

  // Cada variante define apenas o próprio respiro.
  assert.match(block, /--row-pad-y:\s*[^;]+;/);
  assert.match(block, /--row-inset:\s*[^;]+;/);

  // Cresce 2px para fora...
  assert.match(focused, /margin-block:\s*calc\(var\(--row-focus-bleed\) \* -1\);/);
  assert.match(focused, /margin-inline:\s*calc\(var\(--row-inset\) \* -1\);/);
  // ...e devolve 2px por dentro, então o texto não desloca no eixo vertical.
  assert.match(
    focused,
    /padding-block:\s*calc\(var\(--row-pad-y\) \+ var\(--row-focus-bleed\)\);/,
  );
  assert.match(focused, /padding-inline:\s*var\(--row-inset\);/);
  assert.match(focused, /border-radius:\s*var\(--row-focus-radius\);/);

  // Nada de animar layout com altura/fonte.
  assert.equal(focused.includes("height"), false);
  assert.equal(focused.includes("font-size"), false);
});

test("pendência cresce no foco mantendo o respiro do botão de mover", () => {
  const focused = ruleBody(
    load("app/styles/components.css"),
    ".backlog-item:focus-within",
    { containing: "margin-block" },
  );

  assert.match(focused, /margin-block:\s*calc\(var\(--row-focus-bleed\) \* -1\);/);
  assert.match(focused, /padding-inline:\s*calc\(var\(--row-inset\) \+ 2px\) 48px;/);
  assert.match(focused, /border-color:\s*var\(--color-theme-accent-primary\);/);
});

test("meta cresce 2px por lado sobre a textura", () => {
  const css = compact(load("app/styles/metas.css"));

  assert.equal(css.includes(".metas-row:focus-within"), true);
  assert.match(css, /\.metas-row:focus-within \{[^}]*padding-block: 12px;/);
  assert.match(css, /\.metas-row:focus-within \{[^}]*box-shadow:/);
});

test("crescimento respeita prefers-reduced-motion", () => {
  const components = compact(load("app/styles/components.css"));
  const metas = compact(load("app/styles/metas.css"));

  assert.equal(
    components.includes(
      "@media (prefers-reduced-motion: reduce) { .note-block:focus-within, .backlog-item:focus-within { transition: none; } }",
    ),
    true,
  );
  assert.equal(
    metas.includes("@media (prefers-reduced-motion: reduce) { .metas-row { transition: none; } }"),
    true,
  );
});

test("swipe mobile não corta a linha em edição", () => {
  const css = compact(load("app/styles/mobile.css"));

  assert.equal(
    css.includes(".notes-container-mobile .swipe-to-delete-row:has(.note-block:focus-within) { overflow: visible;"),
    true,
  );
});
