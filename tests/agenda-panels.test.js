import test from "node:test";
import assert from "node:assert/strict";

import { buildAgendaPanels } from "../app/routes/agenda/agendaPanels.ts";

test("buildAgendaPanels delegates each panel to its renderer with matching props", () => {
  const calls = [];

  const calendarProps = { mode: "classic" };
  const notesProps = { mode: "notes" };
  const backlogProps = { mode: "backlog" };

  const renderCalendar = (props) => {
    calls.push(["calendar", props]);
    return { kind: "calendar-node", props };
  };
  const renderNotes = (props) => {
    calls.push(["notes", props]);
    return { kind: "notes-node", props };
  };
  const renderBacklog = (props) => {
    calls.push(["backlog", props]);
    return { kind: "backlog-node", props };
  };

  const panels = buildAgendaPanels({
    calendarProps,
    notesProps,
    backlogProps,
    renderCalendar,
    renderNotes,
    renderBacklog,
  });

  assert.deepEqual(calls, [
    ["calendar", calendarProps],
    ["notes", notesProps],
    ["backlog", backlogProps],
  ]);

  assert.deepEqual(panels, {
    calendarContent: { kind: "calendar-node", props: calendarProps },
    notesContent: { kind: "notes-node", props: notesProps },
    backlogList: { kind: "backlog-node", props: backlogProps },
  });
});
