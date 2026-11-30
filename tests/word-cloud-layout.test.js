import test from "node:test";
import assert from "node:assert/strict";

import { layoutWordCloud } from "../app/components/StatisticsView/wordCloudLayout.ts";

const WORDS = [
  { word: "estudar", count: 12 },
  { word: "revisar", count: 9 },
  { word: "projeto", count: 8 },
  { word: "correr", count: 6 },
  { word: "leitura", count: 5 },
  { word: "terapia", count: 4 },
  { word: "mercado", count: 3 },
  { word: "academia", count: 3 },
  { word: "familia", count: 2 },
  { word: "codigo", count: 2 },
];

const BOX = { width: 420, height: 260 };

function intersects(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

test("layoutWordCloud posiciona todas as palavras quando cabem na caixa", () => {
  const placements = layoutWordCloud(WORDS, BOX);

  assert.equal(placements.length, WORDS.length);
  assert.deepEqual(
    placements.map((item) => item.word).sort(),
    WORDS.map((item) => item.word).sort(),
  );
});

test("layoutWordCloud não sobrepõe palavras", () => {
  const placements = layoutWordCloud(WORDS, BOX);

  for (let i = 0; i < placements.length; i += 1) {
    for (let j = i + 1; j < placements.length; j += 1) {
      assert.equal(
        intersects(placements[i], placements[j]),
        false,
        `"${placements[i].word}" sobrepõe "${placements[j].word}"`,
      );
    }
  }
});

test("layoutWordCloud mantém as palavras dentro da caixa", () => {
  const placements = layoutWordCloud(WORDS, BOX);

  for (const item of placements) {
    assert.ok(item.x >= 0, `${item.word}: x=${item.x}`);
    assert.ok(item.y >= 0, `${item.word}: y=${item.y}`);
    assert.ok(item.x + item.width <= BOX.width, `${item.word} passa da largura`);
    assert.ok(item.y + item.height <= BOX.height, `${item.word} passa da altura`);
  }
});

test("layoutWordCloud é determinístico", () => {
  const first = layoutWordCloud(WORDS, BOX);
  const second = layoutWordCloud(WORDS, BOX);

  assert.deepEqual(first, second);
});

test("layoutWordCloud dá mais destaque para palavras mais frequentes", () => {
  const placements = layoutWordCloud(WORDS, BOX);
  const byWord = new Map(placements.map((item) => [item.word, item]));

  assert.ok(byWord.get("estudar").fontSize > byWord.get("codigo").fontSize);
  assert.ok(byWord.get("estudar").fontSize > byWord.get("familia").fontSize);
});

test("layoutWordCloud ignora entradas vazias ou caixa inválida", () => {
  assert.deepEqual(layoutWordCloud([], BOX), []);
  assert.deepEqual(layoutWordCloud(WORDS, { width: 0, height: 260 }), []);
});

test("layoutWordCloud reduz a escala antes de descartar palavras", () => {
  const many = Array.from({ length: 60 }, (_, index) => ({
    word: `palavra${index}`,
    count: 60 - index,
  }));

  const placements = layoutWordCloud(many, { width: 320, height: 220 });

  assert.ok(placements.length > 0);
  assert.ok(placements.length <= many.length);
  assert.ok(
    placements.every((item) => item.fontSize >= 8),
    "fontes não devem ficar ilegíveis",
  );
});
