import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function read(relativePath) {
  return readFileSync(resolve(process.cwd(), relativePath), "utf8");
}

test("time blocking mobile não arrasta nem redimensiona bloco com toque", () => {
  const view = read("app/components/TimeBlockingView/TimeBlockingView.tsx");

  assert.match(
    view,
    /if \(isDayVariant && event\.pointerType !== "mouse"\) return;/,
    "no formato de dia o gesto de toque não pode iniciar arraste/redimensionamento",
  );
});

test("bloco do time blocking mobile permite rolar a página e esconde a alça", () => {
  const css = read("app/styles/time-blocking.css");

  assert.match(
    css,
    /\.time-blocking-column--day \.time-blocking-block\s*\{[\s\S]*?touch-action: pan-y;/,
  );
  assert.match(
    css,
    /\.time-blocking-column--day \.time-blocking-resize-handle\s*\{[\s\S]*?display: none;/,
  );
});
