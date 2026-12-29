import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function read(relativePath) {
  return readFileSync(resolve(process.cwd(), relativePath), "utf8");
}

test("card de Calendário do painel abre a semana no time blocking no mobile", () => {
  const painel = read("app/routes/painel/PainelView.tsx");
  const calendar = read("app/routes/painel/PanelWeekCalendar.tsx");
  const controller = read("app/routes/agenda/useAgendaController.ts");

  assert.match(
    painel,
    /state: \{ openWeekLayout: "time-blocking" \}/,
    "o painel deve abrir a semana no time blocking",
  );
  assert.equal(
    painel.includes('openWeekLayout: "list"'),
    false,
    "o card do calendário não deve abrir a semana em lista",
  );
  assert.match(painel, /onOpenWeek=\{openWeekFromPanel\}/);
  assert.match(calendar, /onTitleClick=\{onOpenWeek\}/);

  // O controller aceita os dois formatos e aplica o layout pedido antes de
  // abrir a folha da semana.
  assert.match(controller, /openWeekLayout\?: MobileWeekLayout/);
  assert.match(controller, /mobile\.setMobileWeekLayout\(openWeekLayout\)/);
  assert.match(controller, /mobile\.openMobileWeek\(\)/);
});
