import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

function read(relativePath) {
  return readFileSync(path.resolve(process.cwd(), relativePath), "utf8");
}

test("editor de rotina oferece horário por dia da semana", () => {
  const editor = read("app/components/RoutineRow/RoutineEditor.tsx");

  assert.equal(
    editor.includes("routine-weekday-times"),
    true,
    "lista de horários por dia ausente no editor",
  );
  assert.equal(editor.includes("applyRoutineScheduleChange"), true);
  assert.equal(
    editor.includes("routineWeekdaySchedule"),
    true,
    "editor precisa ler o horário efetivo do dia",
  );
});

test("grade do Time blocking informa o dia do bloco ao agendar a rotina", () => {
  const view = read("app/components/TimeBlockingView/TimeBlockingView.tsx");

  // Arrastar/redimensionar, régua "Sem horário" e diálogo passam o dia.
  const calls = view.match(/onScheduleRoutine\?\.\([^;]*\);/g) ?? [];
  assert.equal(calls.length >= 3, true, "chamadas de onScheduleRoutine não encontradas");
  for (const call of calls) {
    assert.equal(
      /date:\s*(state\.targetDate|dateStr|draft\.date)/.test(call),
      true,
      `chamada sem o dia do bloco: ${call}`,
    );
  }
});

test("controlador grava o horário no dia quando a rotina tem horários por dia", () => {
  const controller = read("app/routes/agenda/useAgendaController.ts");

  assert.equal(controller.includes("applyRoutineScheduleChange"), true);
  assert.equal(controller.includes("resolveRoutineScheduleTarget"), true);
  assert.equal(controller.includes("weekdayOfDate"), true);
});

test("CSS do horário por dia existe no system de componentes", () => {
  const css = read("app/styles/components.css");

  for (const className of [
    ".routine-weekday-times",
    ".routine-weekday-time-row",
    ".routine-weekday-time-day",
    ".routine-weekday-time-clear",
  ]) {
    assert.equal(css.includes(className), true, `classe ausente: ${className}`);
  }
});
