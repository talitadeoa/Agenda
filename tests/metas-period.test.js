import test from "node:test";
import assert from "node:assert/strict";

import {
  describeMetaPeriod,
  describeMetaStatus,
  ensureMetaStartDates,
  isMetaExpired,
  resolveMetaWindow,
} from "../app/features/metas/domain/metaPeriod.ts";

test("describeMetaPeriod labels preset periods", () => {
  assert.equal(describeMetaPeriod({ period: "week" }), "Semana");
  assert.equal(describeMetaPeriod({ period: "month" }), "Mensal");
  assert.equal(describeMetaPeriod({ period: "year" }), "Ano");
  assert.equal(describeMetaPeriod({ period: "forever" }), "Infinito");
});

test("describeMetaPeriod shows selected months for monthly recurrence", () => {
  assert.equal(
    describeMetaPeriod({ period: "month", months: [1, 2, 11] }),
    "Mensal · Jan, Fev, Nov",
  );
  assert.equal(describeMetaPeriod({ period: "month", months: [] }), "Mensal");
});

test("describeMetaPeriod renders custom date ranges", () => {
  assert.equal(
    describeMetaPeriod({
      period: "custom",
      startDate: "2026-03-01",
      endDate: "2026-04-15",
    }),
    "01/03 – 15/04",
  );
  assert.equal(
    describeMetaPeriod({ period: "custom", startDate: "2026-03-01" }),
    "desde 01/03",
  );
  assert.equal(
    describeMetaPeriod({ period: "custom", endDate: "2026-04-15" }),
    "até 15/04",
  );
  assert.equal(describeMetaPeriod({ period: "custom" }), "Personalizado");
});

test("resolveMetaWindow counts fixed periods from the start date, inclusive", () => {
  assert.deepEqual(
    resolveMetaWindow({ period: "week", startDate: "2026-03-02" }, "2026-03-02"),
    { start: "2026-03-02", end: "2026-03-08", daysLeft: 6, expired: false },
  );
  assert.deepEqual(
    resolveMetaWindow({ period: "year", startDate: "2025-01-01" }, "2025-01-01"),
    { start: "2025-01-01", end: "2025-12-31", daysLeft: 364, expired: false },
  );
});

test("resolveMetaWindow resolves monthly recurrence in selected months", () => {
  assert.deepEqual(
    resolveMetaWindow({ period: "month", months: [1, 6] }, "2026-03-02"),
    { start: "2026-06-01", end: "2026-06-30", daysLeft: 120, expired: false },
  );
  assert.deepEqual(
    resolveMetaWindow({ period: "month", months: [3] }, "2026-03-15"),
    { start: "2026-03-01", end: "2026-03-31", daysLeft: 16, expired: false },
  );
  assert.deepEqual(
    resolveMetaWindow({ period: "month" }, "2026-03-02"),
    { start: "2026-03-01", end: "2026-03-31", daysLeft: 29, expired: false },
  );
});

test("resolveMetaWindow expires the day after the last valid day", () => {
  const meta = { period: "week", startDate: "2026-03-02" };
  assert.equal(isMetaExpired(meta, "2026-03-08"), false);
  assert.equal(isMetaExpired(meta, "2026-03-09"), true);
});

test("resolveMetaWindow keeps custom dates and never expires forever metas", () => {
  assert.deepEqual(resolveMetaWindow({ period: "forever" }, "2026-03-02"), {
    start: null,
    end: null,
    daysLeft: null,
    expired: false,
  });
  assert.deepEqual(
    resolveMetaWindow(
      { period: "custom", startDate: "2026-01-01", endDate: "2026-01-31" },
      "2026-04-01",
    ),
    {
      start: "2026-01-01",
      end: "2026-01-31",
      daysLeft: -60,
      expired: true,
    },
  );
  assert.deepEqual(
    resolveMetaWindow({ period: "custom", startDate: "2026-01-01" }, "2026-04-01"),
    { start: "2026-01-01", end: null, daysLeft: null, expired: false },
  );
});

test("describeMetaStatus appends the deadline to the period label", () => {
  assert.equal(
    describeMetaStatus({ period: "year", startDate: "2026-01-01" }, "2026-09-02"),
    "Ano · faltam 120 dias",
  );
  assert.equal(
    describeMetaStatus({ period: "week", startDate: "2026-03-02" }, "2026-03-07"),
    "Semana · falta 1 dia",
  );
  assert.equal(
    describeMetaStatus({ period: "week", startDate: "2026-03-02" }, "2026-03-08"),
    "Semana · termina hoje",
  );
  assert.equal(
    describeMetaStatus({ period: "week", startDate: "2026-03-02" }, "2026-03-10"),
    "Semana · encerrada",
  );
  assert.equal(describeMetaStatus({ period: "forever" }, "2026-03-10"), "Infinito");
  assert.equal(
    describeMetaStatus(
      { period: "custom", startDate: "2026-03-01", endDate: "2026-04-15" },
      "2026-03-10",
    ),
    "01/03 – 15/04",
  );
  assert.equal(
    describeMetaStatus(
      { period: "custom", startDate: "2026-03-01", endDate: "2026-04-15" },
      "2026-05-01",
    ),
    "01/03 – 15/04 · encerrada",
  );
});

test("ensureMetaStartDates anchors old fixed metas on today", () => {
  const metas = [
    { id: "a", text: "Ano", period: "year", texture: "aurora", active: true },
    { id: "c", text: "Custom", period: "custom", texture: "aurora", active: true },
    { id: "f", text: "Infinito", period: "forever", texture: "aurora", active: true },
    {
      id: "k",
      text: "Com início",
      period: "year",
      startDate: "2025-01-01",
      texture: "aurora",
      active: true,
    },
  ];

  const result = ensureMetaStartDates(metas, "2026-03-02");
  assert.equal(result[0].startDate, "2026-03-02");
  assert.equal(result[1].startDate, undefined);
  assert.equal(result[2].startDate, undefined);
  assert.equal(result[3].startDate, "2025-01-01");
});
