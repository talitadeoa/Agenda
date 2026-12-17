import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

function read(relativePath) {
  return readFileSync(path.resolve(process.cwd(), relativePath), "utf8");
}

/**
 * O diálogo do bloco no Time blocking é o mesmo em todos os caminhos (grade
 * desktop, grade mobile e relógio da lista). Estes contratos garantem que ele
 * continue editando a rotina por inteiro e mostrando as subtarefas do bloco.
 */

test("diálogo do bloco abre o editor completo da rotina", () => {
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
});

test("diálogo do bloco lista as subtarefas do dia do bloco", () => {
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
});

test("grade liga rotina e subtarefas ao diálogo", () => {
  const view = read("app/components/TimeBlockingView/TimeBlockingView.tsx");

  assert.equal(view.includes("useRoutines()"), true);
  assert.match(view, /routine=\{dialogRoutine\}/);
  assert.match(view, /dayNotes=\{dialogDayNotes\}/);
  assert.equal(view.includes("dayNotesByDate"), true);
  assert.match(view, /onSaveRoutine=\{handleSaveRoutine\}/);
});

test("controlador passa o caminho completo da rotina para a grade", () => {
  const controller = read("app/routes/agenda/useAgendaController.ts");

  assert.equal(controller.includes("handleSaveRoutineFromBlock"), true);
  assert.equal(controller.includes("handleCreateBlockSubtask"), true);
  assert.match(controller, /onUpdateRoutine: handleSaveRoutineFromBlock/);
  assert.match(controller, /onRemoveRoutine: handleRemoveRoutine/);
  assert.match(controller, /onCreateSubtask: handleCreateBlockSubtask/);
});

test("diálogo do bloco permite subtarefas, check da tarefa e projeto no mobile", () => {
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
});

test("diálogo do bloco é responsivo no sistema de componentes", () => {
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
});
