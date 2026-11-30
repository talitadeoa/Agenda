import test from "node:test";
import assert from "node:assert/strict";

import {
  formatDayTitle,
  formatDayTitleCompact,
  formatWeekRangeLabel,
  formatWeekRangeLabelCompact,
} from "../app/shared/utils/dateUtils.ts";

test("formatDayTitle renders weekday, day, month and year in pt-BR", () => {
  assert.equal(
    formatDayTitle(new Date(2026, 0, 5, 12)),
    "Segunda-feira, 05 de Janeiro de 2026",
  );
  assert.equal(
    formatDayTitle(new Date(2026, 0, 9, 12)),
    "Sexta-feira, 09 de Janeiro de 2026",
  );
});

test("formatDayTitle can omit the year", () => {
  assert.equal(
    formatDayTitle(new Date(2026, 0, 5, 12), { includeYear: false }),
    "Segunda-feira, 05 de Janeiro",
  );
});

test("formatDayTitleCompact renders short weekday and day without padding", () => {
  assert.equal(
    formatDayTitleCompact(new Date(2026, 0, 5, 12)),
    "seg, 5",
  );
  assert.equal(
    formatDayTitleCompact(new Date(2026, 0, 8, 12)),
    "qui, 8",
  );
  assert.equal(
    formatDayTitleCompact(new Date(2026, 0, 11, 12)),
    "dom, 11",
  );
});

test("formatWeekRangeLabel labels a week inside one month", () => {
  assert.equal(
    formatWeekRangeLabel([
      "2026-11-17",
      "2026-11-18",
      "2026-11-19",
      "2026-11-20",
      "2026-11-21",
      "2026-11-22",
      "2026-11-23",
    ]),
    "17 a 23 de Novembro",
  );
});

test("formatWeekRangeLabel shows both months when the week crosses a month", () => {
  assert.equal(
    formatWeekRangeLabel([
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
    ]),
    "30 de Novembro a 6 de Dezembro",
  );
  assert.equal(formatWeekRangeLabel([]), "");
});

test("formatWeekRangeLabelCompact shortens the week label for narrow headers", () => {
  assert.equal(
    formatWeekRangeLabelCompact([
      "2026-11-17",
      "2026-11-18",
      "2026-11-19",
      "2026-11-20",
      "2026-11-21",
      "2026-11-22",
      "2026-11-23",
    ]),
    "17 – 23 nov",
  );
  assert.equal(
    formatWeekRangeLabelCompact([
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
    ]),
    "30 nov – 6 dez",
  );
  assert.equal(formatWeekRangeLabelCompact([]), "");
});
