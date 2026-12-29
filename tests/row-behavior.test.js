import test from "node:test";
import assert from "node:assert/strict";

import { compactCss, read, ruleBody } from "./helpers/source.js";
import { testGroup } from "./helpers/test.js";

const FOCUS_RING = /box-shadow:\s*inset 0 0 0 1px var\(--color-theme-accent-primary\)/;

function assertNoLayoutShift(focused, label) {
  assert.equal(focused.includes("margin"), false, label);
  assert.equal(focused.includes("padding"), false, label);
}

/**
 * Linha em edição (tarefa/nota, pendência, rotina) tem apenas destaque visual.
 * O contrato evita que margem/padding voltem a mudar no foco e a linha
 * "expanda" ao editar.
 */
testGroup("row-behavior: token de destaque da linha existe sem crescimento por lado (+2)", [
  ["token de destaque da linha existe sem crescimento por lado", () => {
  const css = compactCss(read("app/styles/themes.css"));

  assert.equal(css.includes("--row-focus-radius: 10px;"), true);
  assert.equal(css.includes("--row-focus-bleed"), false);
}],
  ["nota/tarefa destaca no foco sem alterar margem ou padding", () => {
  const css = read("app/styles/components.css");
  const focused = ruleBody(css, ".note-block:focus-within");

  assertNoLayoutShift(focused);
  assert.match(focused, /border-radius:\s*var\(--row-focus-radius\);/);
  assert.match(focused, /background:\s*var\(--color-theme-surface-muted\);/);
  assert.match(focused, FOCUS_RING);
}],
  ["pendência destaca no foco sem crescer e mantém o respiro do botão", () => {
  const css = read("app/styles/components.css");
  const focused = ruleBody(css, ".backlog-item:focus-within", {
    containing: "border-color",
  });

  assertNoLayoutShift(focused);
  assert.match(focused, /border-color:\s*var\(--color-theme-accent-primary\);/);
  assert.match(focused, FOCUS_RING);
}],
]);

testGroup("row-behavior: rotinas destacam no foco sem alterar margem ou padding (+2)", [
  ["rotinas destacam no foco sem alterar margem ou padding", () => {
  const css = read("app/styles/components.css");

  for (const selector of [
    ".routine-row:focus-within",
    ".routine-subtask:focus-within",
  ]) {
    const focused = ruleBody(css, selector);
    assertNoLayoutShift(focused, selector);
  }
}],
  ["destaque respeita prefers-reduced-motion", () => {
  const components = compactCss(read("app/styles/components.css"));

  assert.equal(
    components.includes(
      "@media (prefers-reduced-motion: reduce) { .note-block:focus-within, .backlog-item:focus-within { transition: none; } }",
    ),
    true,
  );
}],
  ["swipe mobile não precisa soltar o recorte da linha em edição", () => {
  const css = compactCss(read("app/styles/mobile.css"));

  assert.equal(
    css.includes(
      ".notes-container-mobile .swipe-to-delete-row:has(.note-block:focus-within)",
    ),
    false,
  );
}],
]);

testGroup("row-behavior: swipe row em repouso não cria camada de composição (+1)", [
  ["swipe row em repouso não cria camada de composição", () => {
  const css = read("app/styles/mobile.css");

  const inner = ruleBody(css, ".swipe-row-inner");
  assert.equal(inner.includes("transform"), false);
  assert.equal(inner.includes("will-change"), false);

  const row = ruleBody(css, ".swipe-to-delete-row");
  assert.equal(row.includes("translateZ("), false);
  assert.equal(row.includes("will-change"), false);

  assert.equal(
    css.includes(".swipe-to-delete-row.is-sliding .swipe-row-inner"),
    true,
  );

  const sliding = ruleBody(css, ".swipe-to-delete-row.swiped .swipe-row-inner");
  assert.equal(sliding.includes("transform: translateX(var(--swipe-x))"), true);
}],
  ["pointerdown em repouso não mexe no estilo da linha", () => {
  const source = read("app/shared/ui/SwipeToDeleteRow.tsx");

  assert.match(source, /if \(startOffset !== 0\) applyOffset\(startOffset\);/);
  assert.match(
    source,
    /classList\.add\("is-dragging", "is-sliding"\)/,
  );
  assert.match(source, /if \(target === 0\) rowRef\.current\?\.classList\.remove\("is-sliding"\)/);
}],
]);
