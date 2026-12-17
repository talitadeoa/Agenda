import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function read(relativePath) {
  return readFileSync(resolve(process.cwd(), relativePath), "utf8");
}

test("visualização dia não mostra humor ao lado da data no desktop nem no mobile", () => {
  const desktopDay = read("app/routes/agenda/AgendaNotesContent.tsx");
  const mobileDay = read("app/layouts/mobile/MobileShell.tsx");

  assert.doesNotMatch(desktopDay, /DayMoodBadge/);
  assert.doesNotMatch(mobileDay, /DayMoodBadge/);
});

test("humor continua disponível no menu e no painel de hoje", () => {
  const userMenu = read("app/components/UserMenu/UserMenu.tsx");
  const painel = read("app/routes/painel/PainelView.tsx");
  const painelMood = read("app/routes/painel/PanelMood.tsx");

  assert.match(userMenu, /<DayMoodModal/);
  assert.match(painel, /<PanelMood/);
  assert.match(painel, /moodByDate\[todayStr\]/);
  assert.match(painel, /dateStr=\{todayStr\}/);
  assert.match(painelMood, /Humor de hoje/);
});
