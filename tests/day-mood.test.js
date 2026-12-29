import test from "node:test";
import assert from "node:assert/strict";

import { read } from "./helpers/source.js";
import {
  buildDayMoodTimeline,
  computeEmojiFrequency,
  dayMoodNotesWithText,
  emojiDistributionByMonth,
  filterTimelineByRange,
  recentEmojisFromTimeline,
  resolveDayMoodUpdate,
} from "../app/features/dayMood/domain/dayMood.ts";
import { dayMoodReducer } from "../app/features/dayMood/store/reducer.ts";
import { dayMoodActions } from "../app/features/dayMood/store/actions.ts";
import { initialDayMoodState } from "../app/features/dayMood/store/state.ts";
import {
  sanitizeDayMood,
  sanitizeDayMoodHistoryEntry,
} from "../app/shared/utils/validation.ts";
import {
  filterEmojiGroups,
  resolveRecentEmojis,
} from "../app/shared/utils/emojiCatalog.ts";
import { searchEmojis } from "../app/shared/utils/emojiSearch.ts";
import { testGroup } from "./helpers/test.js";

const ID = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";
const ID_2 = "b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";

function ids(...values) {
  let index = 0;
  return () => values[index++] ?? `${ID.slice(0, -2)}${index}`;
}

const NOW = new Date("2026-11-24T14:32:00.000Z");

function dayMood(overrides = {}) {
  return {
    id: ID,
    date: "2026-11-24",
    emoji: "😀",
    note: "",
    updatedAt: "2026-11-24T12:00:00.000Z",
    ...overrides,
  };
}

function historyEntry(overrides = {}) {
  return {
    id: ID,
    date: "2026-11-24",
    emoji: "😀",
    note: "",
    selectedAt: "2026-11-24T12:00:00.000Z",
    ...overrides,
  };
}

testGroup("day-mood: primeiro registro do dia cria evento de histórico (+2)", [
  ["primeiro registro do dia cria evento de histórico", () => {
  const plan = resolveDayMoodUpdate({
    current: undefined,
    input: { date: "2026-11-24", emoji: "🌙", note: " dia calmo " },
    now: NOW,
    createId: ids(ID, ID_2),
  });

  assert.equal(plan.shouldRecordHistory, true);
  assert.equal(plan.dayMood.emoji, "🌙");
  assert.equal(plan.dayMood.note, "dia calmo");
  assert.equal(plan.dayMood.updatedAt, NOW.toISOString());
  assert.equal(plan.historyEntry.emoji, "🌙");
  assert.equal(plan.historyEntry.note, "dia calmo");
  assert.equal(plan.historyEntry.selectedAt, NOW.toISOString());
  assert.notEqual(plan.historyEntry.id, plan.dayMood.id);
}],
  ["trocar o emoji atualiza o registro e cria um novo evento", () => {
  const current = dayMood({ emoji: "😀", id: ID });

  const plan = resolveDayMoodUpdate({
    current,
    input: { date: "2026-11-24", emoji: "🎉", note: "" },
    now: NOW,
    createId: ids(ID_2),
  });

  assert.equal(plan.shouldRecordHistory, true);
  // O registro do dia mantém o mesmo id: é atualização, não duplicação.
  assert.equal(plan.dayMood.id, ID);
  assert.equal(plan.dayMood.emoji, "🎉");
  assert.equal(plan.dayMood.date, "2026-11-24");
  assert.equal(plan.historyEntry.emoji, "🎉");
}],
  ["atualizar só a nota não cria evento de histórico", () => {
  const current = dayMood({ emoji: "😀" });

  const plan = resolveDayMoodUpdate({
    current,
    input: { date: "2026-11-24", emoji: "😀", note: "nota nova" },
    now: NOW,
    createId: ids(ID_2),
  });

  assert.equal(plan.shouldRecordHistory, false);
  assert.equal(plan.historyEntry, null);
  assert.equal(plan.dayMood.note, "nota nova");
  assert.equal(plan.dayMood.id, current.id);
}],
]);

testGroup("day-mood: registro sem emoji não entra no histórico (+2)", [
  ["registro sem emoji não entra no histórico", () => {
  const plan = resolveDayMoodUpdate({
    current: dayMood({ emoji: "😀" }),
    input: { date: "2026-11-24", emoji: "   ", note: "" },
    now: NOW,
    createId: ids(ID_2),
  });

  assert.equal(plan.shouldRecordHistory, false);
  assert.equal(plan.dayMood.emoji, "");
}],
  ["timeline ordena do mais novo para o mais antigo e inclui registros sem histórico", () => {
  const timeline = buildDayMoodTimeline(
    [
      dayMood({
        id: ID,
        date: "2026-11-20",
        emoji: "🌙",
        updatedAt: "2026-11-20T12:00:00.000Z",
      }),
      dayMood({
        id: ID_2,
        date: "2026-11-22",
        emoji: "☀️",
        updatedAt: "2026-11-22T12:00:00.000Z",
      }),
    ],
    [
      historyEntry({
        id: "h1",
        date: "2026-11-21",
        emoji: "😀",
        selectedAt: "2026-11-21T10:00:00.000Z",
      }),
    ],
  );

  assert.deepEqual(
    timeline.map((entry) => entry.emoji),
    ["☀️", "😀", "🌙"],
  );
}],
  ["timeline não duplica evento já registrado para o mesmo dia e emoji", () => {
  const timeline = buildDayMoodTimeline(
    [dayMood({ date: "2026-11-24", emoji: "😀" })],
    [
      historyEntry({
        id: "h1",
        date: "2026-11-24",
        emoji: "😀",
        selectedAt: "2026-11-24T10:00:00.000Z",
      }),
    ],
  );

  assert.equal(timeline.length, 1);
  assert.equal(timeline[0].id, "h1");
}],
]);

testGroup("day-mood: computeEmojiFrequency conta seleções e dias distintos (+2)", [
  ["computeEmojiFrequency conta seleções e dias distintos", () => {
  const timeline = [
    historyEntry({ id: "1", date: "2026-11-24", emoji: "😀", selectedAt: "2026-11-24T12:00:00.000Z" }),
    historyEntry({ id: "2", date: "2026-11-23", emoji: "😀", selectedAt: "2026-11-23T12:00:00.000Z" }),
    historyEntry({ id: "3", date: "2026-11-22", emoji: "🌙", selectedAt: "2026-11-22T12:00:00.000Z" }),
    historyEntry({ id: "4", date: "2026-11-24", emoji: "🌙", selectedAt: "2026-11-24T18:00:00.000Z" }),
    historyEntry({ id: "5", date: "2026-11-24", emoji: "😀", selectedAt: "2026-11-24T19:00:00.000Z" }),
  ];

  const [first, second] = computeEmojiFrequency(timeline);

  assert.equal(first.emoji, "😀");
  assert.equal(first.count, 3);
  assert.equal(first.days, 2);
  assert.equal(first.firstSelectedAt, "2026-11-23T12:00:00.000Z");
  assert.equal(first.lastSelectedAt, "2026-11-24T19:00:00.000Z");

  assert.equal(second.emoji, "🌙");
  assert.equal(second.count, 2);
  assert.equal(second.days, 2);
}],
  ["recentEmojisFromTimeline devolve emojis únicos na ordem do mais novo", () => {
  const recent = recentEmojisFromTimeline(
    [
      historyEntry({ id: "1", emoji: "😀", selectedAt: "2026-11-24T12:00:00.000Z" }),
      historyEntry({ id: "2", emoji: "🌙", selectedAt: "2026-11-23T12:00:00.000Z" }),
      historyEntry({ id: "3", emoji: "😀", selectedAt: "2026-11-22T12:00:00.000Z" }),
      historyEntry({ id: "4", emoji: "☀️", selectedAt: "2026-11-21T12:00:00.000Z" }),
    ],
    2,
  );

  assert.deepEqual(recent, ["😀", "🌙"]);
}],
  ["dayMoodNotesWithText só devolve dias com nota, do mais recente", () => {
  const notes = dayMoodNotesWithText([
    dayMood({ id: "1", date: "2026-11-20", note: "" }),
    dayMood({ id: "2", date: "2026-11-21", note: "dia bom" }),
    dayMood({ id: "3", date: "2026-11-22", note: "  " }),
    dayMood({ id: "4", date: "2026-11-23", note: "cansada" }),
  ]);

  assert.deepEqual(
    notes.map((item) => [item.date, item.note]),
    [
      ["2026-11-23", "cansada"],
      ["2026-11-21", "dia bom"],
    ],
  );
}],
]);

testGroup("day-mood: emojiDistributionByMonth agrupa seleções por mês (+2)", [
  ["emojiDistributionByMonth agrupa seleções por mês", () => {
  const months = emojiDistributionByMonth([
    historyEntry({ id: "1", date: "2026-11-24", emoji: "😀" }),
    historyEntry({ id: "2", date: "2026-11-02", emoji: "😀" }),
    historyEntry({ id: "3", date: "2026-10-30", emoji: "🌙" }),
  ]);

  assert.deepEqual(
    months.map((month) => [month.month, month.counts.get("😀") ?? 0]),
    [
      ["2026-11", 2],
      ["2026-10", 0],
    ],
  );
}],
  ["filterTimelineByRange respeita início e fim do período", () => {
  const filtered = filterTimelineByRange(
    [
      historyEntry({ id: "1", date: "2026-11-24" }),
      historyEntry({ id: "2", date: "2026-11-01" }),
      historyEntry({ id: "3", date: "2026-10-31" }),
    ],
    "2026-11-01",
    "2026-11-30",
  );

  assert.deepEqual(
    filtered.map((entry) => entry.id),
    ["1", "2"],
  );
}],
  ["sanitizeDayMood normaliza emoji, nota e data", () => {
  const safe = sanitizeDayMood({
    id: ID,
    date: "2026-11-24",
    emoji: " 🌙 ",
    note: "<b>dia</b> calmo",
    updatedAt: "2026-11-24T10:00:00.000Z",
  });

  assert.equal(safe.id, ID);
  assert.equal(safe.date, "2026-11-24");
  assert.equal(safe.emoji, "🌙");
  assert.equal(safe.note, "dia calmo");
  assert.equal(safe.updatedAt, "2026-11-24T10:00:00.000Z");

  const invalid = sanitizeDayMood({ date: "24/11/2026", emoji: "x".repeat(40) });
  assert.equal(invalid.date, "");
  assert.equal(invalid.emoji.length <= 8, true);
}],
]);

testGroup("day-mood: sanitizeDayMoodHistoryEntry exige data válida e usa fallback de horário (+2)", [
  ["sanitizeDayMoodHistoryEntry exige data válida e usa fallback de horário", () => {
  const safe = sanitizeDayMoodHistoryEntry({
    id: ID,
    date: "2026-11-24",
    emoji: "😀",
    note: "",
    selectedAt: "not-a-date",
  });

  assert.equal(safe.date, "2026-11-24");
  assert.equal(safe.selectedAt, "2026-11-24T12:00:00.000Z");
}],
  ["reducer guarda registro por dia e histórico ordenado", () => {
  const older = historyEntry({ id: "h1", selectedAt: "2026-11-22T10:00:00.000Z" });
  const newer = historyEntry({ id: "h2", selectedAt: "2026-11-24T10:00:00.000Z" });

  let state = dayMoodReducer(
    initialDayMoodState,
    dayMoodActions.setAll([dayMood()], [older]),
  );
  assert.equal(state.isLoaded, true);
  assert.equal(state.byDate["2026-11-24"].emoji, "😀");

  state = dayMoodReducer(state, dayMoodActions.upsert(dayMood({ emoji: "🌙" }), newer));

  assert.equal(state.byDate["2026-11-24"].emoji, "🌙");
  assert.deepEqual(
    state.history.map((entry) => entry.id),
    ["h2", "h1"],
  );
}],
  ["reducer substitui evento existente no upsert (sem duplicar)", () => {
  const entry = historyEntry({ id: "h1" });

  let state = dayMoodReducer(
    initialDayMoodState,
    dayMoodActions.setAll([], [entry]),
  );
  state = dayMoodReducer(state, dayMoodActions.upsert(dayMood(), entry));

  assert.equal(state.history.length, 1);
}],
]);

testGroup("day-mood: searchEmojis encontra por rótulo, palavra-chave e emoji exato (+2)", [
  ["searchEmojis encontra por rótulo, palavra-chave e emoji exato", () => {
  const entries = [
    { emoji: "😀", label: "rosto risonho", keywords: "feliz sorriso" },
    { emoji: "🌙", label: "lua", keywords: "noite dormir" },
    { emoji: "☕", label: "café", keywords: "bebida quente" },
  ];

  assert.deepEqual(
    searchEmojis(entries, "feliz").map((entry) => entry.emoji),
    ["😀"],
  );
  assert.deepEqual(
    searchEmojis(entries, "cafe").map((entry) => entry.emoji),
    ["☕"],
  );
  assert.deepEqual(
    searchEmojis(entries, "🌙").map((entry) => entry.emoji),
    ["🌙"],
  );
  assert.equal(searchEmojis(entries, "").length, 3);
}],
  ["filterEmojiGroups remove grupos sem resultado e resolveRecentEmojis deduplica", () => {
  const groups = [
    {
      key: "smileys",
      label: "Carinhas",
      icon: "😀",
      emojis: [{ emoji: "😀", label: "rosto risonho", keywords: "feliz" }],
    },
    {
      key: "travel",
      label: "Viagens",
      icon: "✈️",
      emojis: [{ emoji: "✈️", label: "avião", keywords: "viagem" }],
    },
  ];

  const filtered = filterEmojiGroups(groups, "feliz");
  assert.deepEqual(
    filtered.map((group) => group.key),
    ["smileys"],
  );

  const recents = resolveRecentEmojis(["✈️", "😀", "✈️"], groups, 4);
  assert.deepEqual(
    recents.map((entry) => entry.emoji),
    ["✈️", "😀"],
  );
}],
  ["DayMoodProvider revalida humor ao voltar o foco, a visibilidade e a rede", () => {
  const source = read("app/features/dayMood/store/context.tsx");

  assert.match(source, /visibilitychange/);
  assert.match(source, /addEventListener\("focus", refresh\)/);
  assert.match(source, /addEventListener\("online", refresh\)/);
  assert.match(source, /addEventListener\("storage", handleStorage\)/);
  assert.match(source, /STORAGE_KEYS\.DAY_MOODS/);
  assert.match(source, /pendingSavesRef/);
}],
]);

testGroup("day-mood: DayMoodModal não retorna antes dos hooks (ordem de hooks estável) (+2)", [
  ["DayMoodModal não retorna antes dos hooks (ordem de hooks estável)", () => {
  const source = read("app/components/DayMood/DayMoodModal.tsx");

  const earlyReturn = source.indexOf("if (!isOpen) return null;");
  const lastHook = Math.max(
    source.lastIndexOf("useState("),
    source.lastIndexOf("useEffect("),
    source.lastIndexOf("useMemo("),
    source.lastIndexOf("useCallback("),
  );

  assert.notEqual(earlyReturn, -1, "faltou o early return do modal fechado");
  assert.ok(
    lastHook < earlyReturn,
    "todo hook deve vir antes do `if (!isOpen) return null;`",
  );
}],
  ["humor sem registro usa o emoji felizinho padrão no painel e no modal", () => {
  const painelMood = read("app/routes/painel/PanelMood.tsx");
  const modal = read("app/components/DayMood/DayMoodModal.tsx");
  const constants = read("app/shared/constants/emojiUsage.ts");

  assert.match(constants, /DAY_MOOD_EMPTY_EMOJI = "\u{1F642}"/u);
  assert.match(painelMood, /emoji \|\| DAY_MOOD_EMPTY_EMOJI/);
  assert.match(modal, /emoji \|\| DAY_MOOD_EMPTY_EMOJI/);
  assert.doesNotMatch(painelMood, /🫥/);
  assert.doesNotMatch(modal, /🫥/);
}],
  ["visualização dia não mostra humor ao lado da data no desktop nem no mobile", () => {
  const desktopDay = read("app/routes/agenda/AgendaNotesContent.tsx");
  const mobileDay = read("app/layouts/mobile/MobileShell.tsx");

  assert.doesNotMatch(desktopDay, /DayMoodBadge/);
  assert.doesNotMatch(mobileDay, /DayMoodBadge/);
}],
]);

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
