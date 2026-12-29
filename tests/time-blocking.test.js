import test from "node:test";
import assert from "node:assert/strict";

import {
  MIN_BLOCK_MINUTES,
  assignLanes,
  buildDayTimeBlocks,
  buildWeekTimeBlocks,
  buildMoveUpdate,
  buildResizeUpdate,
  clampBlockEnd,
  clampBlockStart,
  deltaYToMinutes,
  formatMinutesToTime,
  minutesToPixels,
  parseTimeToMinutes,
  resolveHourMarks,
  resolveMovedStart,
  resolveNoteTimes,
  resolveResizedEnd,
  resolveSlotRangeFromOffset,
  resolveTimeBlockDensity,
  resolveTimeWindow,
  selectUnscheduledNotes,
  snapMinutes,
  suggestStartMinutes,
} from "../app/shared/utils/timeBlocking.ts";
import { sanitizeNoteBlock } from "../app/shared/utils/validation.ts";
import { read } from "./helpers/source.js";
import { testGroup } from "./helpers/test.js";

const NOTE_A = "3f4a1c62-9d5e-4c1a-8f2b-6a7c8d9e0f11";
const NOTE_B = "8b7c6d5e-4f3a-4b2c-9d1e-0f1a2b3c4d5e";
const NOTE_C = "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";

testGroup("time-blocking: parseTimeToMinutes accepts HH:MM, H:MM:SS and 24:00 (+2)", [
  ["parseTimeToMinutes accepts HH:MM, H:MM:SS and 24:00", () => {
  assert.equal(parseTimeToMinutes("09:30"), 570);
  assert.equal(parseTimeToMinutes("9:30"), 570);
  assert.equal(parseTimeToMinutes("10:15:00"), 615);
  assert.equal(parseTimeToMinutes("24:00"), 1440);
  assert.equal(parseTimeToMinutes("24:00:00"), 1440);
}],
  ["parseTimeToMinutes rejects invalid values", () => {
  for (const value of ["", null, undefined, "25:00", "09:60", "abc", "9h"]) {
    assert.equal(parseTimeToMinutes(value), null);
  }
}],
  ["formatMinutesToTime pads and clamps to the day", () => {
  assert.equal(formatMinutesToTime(570), "09:30");
  assert.equal(formatMinutesToTime(0), "00:00");
  assert.equal(formatMinutesToTime(1440), "24:00");
  assert.equal(formatMinutesToTime(1500), "24:00");
  assert.equal(formatMinutesToTime(-30), "00:00");
}],
]);

testGroup("time-blocking: snapMinutes rounds to the 15-minute grid (+2)", [
  ["snapMinutes rounds to the 15-minute grid", () => {
  assert.equal(snapMinutes(7), 0);
  assert.equal(snapMinutes(8), 15);
  assert.equal(snapMinutes(52), 45);
  assert.equal(snapMinutes(53), 60);
}],
  ["resolveNoteTimes fills a default duration and flags next-day ends", () => {
  const filled = resolveNoteTimes({ startTime: "10:00" });
  assert.equal(filled?.startMin, 600);
  assert.equal(filled?.durationMin, 30);

  const crossing = resolveNoteTimes({ startTime: "23:30", endTime: "00:30" });
  assert.equal(crossing?.endMin, 1440);
  assert.equal(crossing?.endsNextDay, true);
  assert.equal(crossing?.endTime, "00:30");

  assert.equal(resolveNoteTimes({}), null);
  assert.equal(resolveNoteTimes({ startTime: "24:00" }), null);
}],
  ["clamp helpers keep blocks inside the day and above the minimum", () => {
  assert.equal(clampBlockStart(-60, 60), 0);
  assert.equal(clampBlockStart(1430, 60), 1380);
  assert.equal(clampBlockEnd(570, 570), 570 + MIN_BLOCK_MINUTES);
  assert.equal(clampBlockEnd(600, 570), 600);
  assert.equal(clampBlockEnd(2000, 570), 1440);
}],
]);

testGroup("time-blocking: move keeps duration and resize preserves the start (+2)", [
  ["move keeps duration and resize preserves the start", () => {
  const moved = resolveMovedStart(600, 90, 30);
  assert.equal(moved, 630);
  assert.equal(moved + 90, 720);

  const resized = resolveResizedEnd(600, 660, 30);
  assert.equal(resized, 690);
}],
  ["drag helpers convert pixels with the 15-minute snap", () => {
  const hourHeight = 64;
  assert.equal(minutesToPixels(60, hourHeight), 64);
  assert.equal(deltaYToMinutes(64, hourHeight), 60);
  assert.equal(deltaYToMinutes(1, hourHeight), 0);
  assert.equal(deltaYToMinutes(4, hourHeight), 0);
  assert.equal(deltaYToMinutes(8, hourHeight), 15);
  assert.equal(deltaYToMinutes(15, hourHeight), 15);
}],
  ["buildMoveUpdate and buildResizeUpdate produce persisted times", () => {
  assert.deepEqual(buildMoveUpdate(600, 60), {
    startTime: "10:00",
    endTime: "11:00",
  });
  assert.deepEqual(buildResizeUpdate(600, 690), {
    startTime: "10:00",
    endTime: "11:30",
  });
}],
]);

testGroup("time-blocking: assignLanes distributes overlapping blocks side by side (+2)", [
  ["assignLanes distributes overlapping blocks side by side", () => {
  const lanes = assignLanes([
    { id: "a", startMin: 600, endMin: 660 },
    { id: "b", startMin: 630, endMin: 690 },
    { id: "c", startMin: 720, endMin: 780 },
  ]);

  assert.deepEqual(lanes.get("a"), { lane: 0, laneCount: 2 });
  assert.deepEqual(lanes.get("b"), { lane: 1, laneCount: 2 });
  assert.deepEqual(lanes.get("c"), { lane: 0, laneCount: 1 });
}],
  ["buildDayTimeBlocks ignores subtasks and unscheduled notes", () => {
  const blocks = buildDayTimeBlocks(
    [
      {
        id: NOTE_A,
        text: "Foco #trabalho",
        isCheckbox: true,
        completed: false,
        startTime: "09:00",
        endTime: "11:00",
      },
      {
        id: NOTE_B,
        text: "Sem horário",
        isCheckbox: true,
        completed: false,
      },
      {
        id: NOTE_C,
        text: "Subtarefa",
        isCheckbox: true,
        completed: false,
        parentId: NOTE_A,
        startTime: "09:00",
        endTime: "09:30",
      },
    ],
    "2026-11-24",
  );

  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].text, "Foco #trabalho");
  assert.equal(blocks[0].durationMin, 120);
  assert.equal(blocks[0].dateStr, "2026-11-24");
}],
  ["buildWeekTimeBlocks groups by date and keeps gaps free", () => {
  const week = buildWeekTimeBlocks({
    "2026-11-24": [
      {
        id: NOTE_A,
        text: "Treino",
        isCheckbox: true,
        completed: false,
        startTime: "07:00",
        endTime: "08:00",
      },
    ],
    "2026-11-25": [],
  });

  assert.equal(week["2026-11-24"].length, 1);
  assert.equal(week["2026-11-25"].length, 0);
}],
]);

testGroup("time-blocking: time window expands for blocks outside 06:00–23:00 (+2)", [
  ["time window expands for blocks outside 06:00–23:00", () => {
  const window = resolveTimeWindow([
    { startMin: 5 * 60, endMin: 5 * 60 + 30 },
    { startMin: 23 * 60 + 30, endMin: 24 * 60 },
  ]);

  assert.equal(window.startMin, 5 * 60);
  assert.equal(window.endMin, 24 * 60);
  assert.deepEqual(resolveHourMarks({ startMin: 360, endMin: 480 }), [
    360, 420, 480,
  ]);
}],
  ["suggestStartMinutes finds the next free slot", () => {
  const start = suggestStartMinutes([
    { startMin: 540, endMin: 600 },
    { startMin: 600, endMin: 630 },
  ]);
  assert.equal(start, 630);

  assert.equal(suggestStartMinutes([]), 540);
}],
  ["resolveSlotRangeFromOffset converte o clique no vazio em horário", () => {
  const window = { startMin: 6 * 60, endMin: 23 * 60 };

  // Clique no topo da grade: começa na janela, com a duração padrão.
  assert.deepEqual(resolveSlotRangeFromOffset(0, window, 64), {
    startMin: 6 * 60,
    endMin: 6 * 60 + 30,
  });

  // 9h de grade (9 * 64 px) + 10 px (~9 min) arredondados para 15 min.
  assert.deepEqual(resolveSlotRangeFromOffset(9 * 64 + 10, window, 64), {
    startMin: 15 * 60 + 15,
    endMin: 15 * 60 + 45,
  });

  // Perto do fim da janela o bloco recua para caber inteiro.
  assert.deepEqual(resolveSlotRangeFromOffset(2000, window, 64), {
    startMin: 22 * 60 + 30,
    endMin: 23 * 60,
  });

  // Duração explícita (arrastar para marcar o intervalo).
  assert.deepEqual(resolveSlotRangeFromOffset(0, window, 64, 90), {
    startMin: 6 * 60,
    endMin: 7 * 60 + 30,
  });

  // Duração mínima de 15 min.
  assert.deepEqual(resolveSlotRangeFromOffset(0, window, 64, 5), {
    startMin: 6 * 60,
    endMin: 6 * 60 + 15,
  });
}],
]);

testGroup("time-blocking: resolveTimeBlockDensity prioriza o texto em blocos curtos (+2)", [
  ["resolveTimeBlockDensity prioriza o texto em blocos curtos", () => {
  assert.equal(resolveTimeBlockDensity(15), "compact");
  assert.equal(resolveTimeBlockDensity(30), "compact");
  assert.equal(resolveTimeBlockDensity(45), "compact");
  assert.equal(resolveTimeBlockDensity(60), "tight");
  assert.equal(resolveTimeBlockDensity(90), "tight");
  assert.equal(resolveTimeBlockDensity(120), "full");
  assert.equal(resolveTimeBlockDensity(Number.NaN), "full");
}],
  ["selectUnscheduledNotes keeps tasks without schedule only", () => {
  const unscheduled = selectUnscheduledNotes([
    { id: NOTE_A, text: "Com horário", isCheckbox: true, completed: false, startTime: "09:00" },
    { id: NOTE_B, text: "Sem horário", isCheckbox: true, completed: false },
    { id: NOTE_C, text: "", isCheckbox: true, completed: false },
  ]);

  assert.deepEqual(unscheduled.map((note) => note.id), [NOTE_B]);
}],
  ["sanitizeNoteBlock normalizes and clears the schedule", () => {
  const scheduled = sanitizeNoteBlock({
    id: NOTE_A,
    text: "Bloco",
    startTime: "09:05:00",
    endTime: "10:20",
  });
  assert.equal(scheduled.startTime, "09:05");
  assert.equal(scheduled.endTime, "10:20");

  const cleared = sanitizeNoteBlock({
    id: NOTE_A,
    text: "Bloco",
    startTime: "",
    endTime: "10:20",
  });
  assert.equal(cleared.startTime, undefined);
  assert.equal(cleared.endTime, undefined);

  const invalid = sanitizeNoteBlock({
    id: NOTE_B,
    text: "Bloco",
    startTime: "99:99",
    endTime: "10:20",
  });
  assert.equal(invalid.startTime, undefined);
}],
]);


testGroup("time-blocking: diálogo do bloco abre o editor completo da rotina (+2)", [
  ["diálogo do bloco abre o editor completo da rotina", () => {
  const dialog = read("app/components/TimeBlockingView/TimeBlockingTaskDialog.tsx");

  assert.equal(
    dialog.includes("RoutineRow"),
    true,
    "diálogo precisa usar o mesmo editor do menu de rotinas",
  );
  assert.match(
    dialog,
    /showSchedule=\{isEditingRoutine\}/,
    "na edição da rotina a seção de horário (inclusive por dia) precisa aparecer",
  );
  assert.match(
    dialog,
    /onSaveRoutine\(routine\.id, \{/,
    "salvar precisa mandar o patch inteiro da rotina",
  );
  assert.equal(dialog.includes("weekdayTimes: routineDraft.weekdayTimes"), true);
  assert.equal(dialog.includes("commitImmediately"), true);
}],
  ["diálogo do bloco lista as subtarefas do dia do bloco", () => {
  const dialog = read("app/components/TimeBlockingView/TimeBlockingTaskDialog.tsx");

  assert.equal(dialog.includes("time-blocking-subtask-list"), true);
  assert.match(
    dialog,
    /dayNotes\s*\n?\s*\.filter\(\(item\) => item\.parentId === note\.id\)/,
    "as subtarefas vêm das notas filhas do dia",
  );
  assert.equal(
    dialog.includes("onCreateSubtask"),
    true,
    "adicionar subtarefa pelo bloco precisa criar a nota filha",
  );
}],
  ["grade liga rotina e subtarefas ao diálogo", () => {
  const view = read("app/components/TimeBlockingView/TimeBlockingView.tsx");

  assert.equal(view.includes("useRoutines()"), true);
  assert.match(view, /routine=\{dialogRoutine\}/);
  assert.match(view, /dayNotes=\{dialogDayNotes\}/);
  assert.equal(view.includes("dayNotesByDate"), true);
  assert.match(view, /onSaveRoutine=\{handleSaveRoutine\}/);
}],
]);

testGroup("time-blocking: controlador passa o caminho completo da rotina para a grade (+2)", [
  ["controlador passa o caminho completo da rotina para a grade", () => {
  const controller = read("app/routes/agenda/useAgendaController.ts");

  assert.equal(controller.includes("handleSaveRoutineFromBlock"), true);
  assert.equal(controller.includes("handleCreateBlockSubtask"), true);
  assert.match(controller, /onUpdateRoutine: handleSaveRoutineFromBlock/);
  assert.match(controller, /onRemoveRoutine: handleRemoveRoutine/);
  assert.match(controller, /onCreateSubtask: handleCreateBlockSubtask/);
}],
  ["diálogo do bloco permite subtarefas, check da tarefa e projeto no mobile", () => {
  const dialog = read("app/components/TimeBlockingView/TimeBlockingTaskDialog.tsx");
  const view = read("app/components/TimeBlockingView/TimeBlockingView.tsx");
  const calendar = read("app/components/CalendarView/CalendarView.tsx");
  const weekNotes = read("app/features/notes/hooks/useWeekNotes.ts");
  const notesStore = read("app/features/notes/store/context.tsx");

  assert.equal(dialog.includes("<TimeBlockingTimePicker"), true);
  assert.equal(dialog.includes("Projeto (opcional)"), true);
  assert.equal(dialog.includes("Projeto da tarefa"), true);
  assert.equal(dialog.includes("showCompletedRow"), true);
  assert.equal(dialog.includes("focusedSubtaskId"), true);
  assert.equal(dialog.includes("onCreateSubtask?.(dateStr, parentId, text)"), true);
  assert.equal(view.includes("projectChanged"), true);
  assert.equal(view.includes("projectId: draft.projectId"), true);
  assert.equal(calendar.includes("projectId: draft.projectId"), true);
  assert.equal(weekNotes.includes("clean.projectId"), true);
  assert.equal(notesStore.includes("projectId: updates.projectId.trim() || undefined"), true);

  const css = read("app/styles/time-blocking.css");
  assert.match(css, /\.time-blocking-time-menu\s*\{[\s\S]*?background: var\(--color-theme-bg-secondary\);/);
  assert.match(css, /\.time-blocking-time-option\.is-selected\s*\{[\s\S]*?var\(--color-theme-accent-primary\)/);
}],
  ["diálogo do bloco é responsivo no sistema de componentes", () => {
  const css = read("app/styles/time-blocking.css");

  for (const className of [
    ".time-blocking-dialog-body",
    ".time-blocking-subtask-list",
    ".time-blocking-subtask-row",
    ".time-blocking-subtask-add",
    ".time-blocking-chips",
  ]) {
    assert.equal(css.includes(className), true, `classe ausente: ${className}`);
  }

  assert.equal(
    /@media \(max-width: 1024px\)[\s\S]*\.time-blocking-form-actions[\s\S]*grid-template-columns/.test(
      css,
    ),
    true,
    "no mobile as ações do diálogo precisam empilhar",
  );
}],
]);

testGroup("time-blocking: time blocking mobile não arrasta nem redimensiona bloco com toque (+1)", [
  ["time blocking mobile não arrasta nem redimensiona bloco com toque", () => {
  const view = read("app/components/TimeBlockingView/TimeBlockingView.tsx");

  assert.match(
    view,
    /if \(isDayVariant && event\.pointerType !== "mouse"\) return;/,
    "no formato de dia o gesto de toque não pode iniciar arraste/redimensionamento",
  );
}],
  ["bloco do time blocking mobile permite rolar a página e esconde a alça", () => {
  const css = read("app/styles/time-blocking.css");

  assert.match(
    css,
    /\.time-blocking-column--day \.time-blocking-block\s*\{[\s\S]*?touch-action: pan-y;/,
  );
  assert.match(
    css,
    /\.time-blocking-column--day \.time-blocking-resize-handle\s*\{[\s\S]*?display: none;/,
  );
}],
]);
