import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

function load(relativePath) {
  return readFileSync(path.resolve(process.cwd(), relativePath), "utf8");
}

function ruleBody(css, selector) {
  const index = css.indexOf(`${selector} {`);
  assert.notEqual(index, -1, `Regra ausente: ${selector}`);
  const start = css.indexOf("{", index);
  const end = css.indexOf("}", start);
  return css.slice(start + 1, end).replace(/\s+/g, " ").trim();
}

/**
 * Em mobile, um `transform`/`will-change` parado sobre o texto da nota cria uma
 * camada de composição e o toque no contenteditable para de abrir o teclado.
 * A linha só pode virar camada durante o gesto (ou aberta).
 */
test("swipe row em repouso não cria camada de composição", () => {
  const css = load("app/styles/mobile.css");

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
});

test("pointerdown em repouso não mexe no estilo da linha", () => {
  const source = load("app/shared/ui/SwipeToDeleteRow.tsx");

  assert.match(source, /if \(startOffset !== 0\) applyOffset\(startOffset\);/);
  assert.match(
    source,
    /classList\.add\("is-dragging", "is-sliding"\)/,
  );
  assert.match(source, /if \(target === 0\) rowRef\.current\?\.classList\.remove\("is-sliding"\)/);
});
