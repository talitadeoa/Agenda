import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { topWords, wordsByMoonPhase } from "../app/features/stats/domain/computeStats.ts";

function task(overrides) {
  return {
    id: overrides.id ?? "note",
    date: overrides.date,
    text: overrides.text ?? "tarefa",
    isCheckbox: overrides.isCheckbox ?? true,
    completed: overrides.completed ?? true,
    routineId: overrides.routineId ?? null,
    parentId: overrides.parentId ?? null,
  };
}

test("wordsByMoonPhase expõe shortLabel para o seletor de fases", () => {
  const groups = wordsByMoonPhase([
    task({ date: "2026-02-01", text: "estudar" }),
    task({ date: "2026-02-02", text: "correr" }),
  ]);

  assert.ok(groups.length > 0);
  for (const group of groups) {
    assert.equal(typeof group.shortLabel, "string");
    assert.ok(group.shortLabel.length > 0);
  }
});

test("topWords devolve as palavras de todas as fases juntas", () => {
  const notes = [
    task({ date: "2026-02-01", text: "estudar codigo" }),
    task({ date: "2026-02-02", text: "correr estudar" }),
  ];

  const all = topWords(notes, 20);
  const grouped = wordsByMoonPhase(notes, 20).flatMap((group) => group.words);

  const sum = (words) =>
    words.reduce((total, item) => total + item.count, 0);

  assert.equal(sum(all), sum(grouped));
  assert.equal(
    all.find((item) => item.word === "estudar").count,
    grouped
      .filter((item) => item.word === "estudar")
      .reduce((total, item) => total + item.count, 0),
  );
});

test("nuvem mostra todas as fases quando nenhuma está selecionada", () => {
  const source = readFileSync(
    resolve(process.cwd(), "app/components/StatisticsView/StatisticsView.tsx"),
    "utf8",
  );
  const compact = source.replace(/\s+/g, " ");

  assert.match(
    compact,
    /activeMoonGroup \? activeMoonGroup\.words : stats\.moonAllWords/,
  );
  assert.match(compact, /aria-pressed=\{activeMoonGroup === null\}/);
  assert.match(compact, /Todas as fases/);
});

test("useStats alimenta moonAllWords com todas as palavras do período", () => {
  const source = readFileSync(
    resolve(process.cwd(), "app/features/stats/hooks/useStats.ts"),
    "utf8",
  );
  const compact = source.replace(/\s+/g, " ");

  assert.match(compact, /moonAllWords: moonEnabled \? topWords\(taskNotes, MOON_WORDS_LIMIT\) : \[\]/);
});
