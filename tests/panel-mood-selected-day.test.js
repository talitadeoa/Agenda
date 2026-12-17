import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function read(relativePath) {
  return readFileSync(resolve(process.cwd(), relativePath), "utf8");
}

test("humor do painel segue o dia selecionado no calendário", () => {
  const view = read("app/routes/painel/PainelView.tsx");

  assert.match(view, /moodByDate\[selectedDateStr\]/);
  assert.match(view, /shiftDateString\(selectedDateStr,/);
  assert.match(view, /dateStr=\{selectedDateStr\}/);
  assert.doesNotMatch(view, /dateStr=\{todayStr\}/);
});

test("card de humor do painel não fala só em hoje", () => {
  const mood = read("app/routes/painel/PanelMood.tsx");

  assert.doesNotMatch(mood, /Humor de hoje/);
  assert.match(mood, /Humor do dia/);
});
