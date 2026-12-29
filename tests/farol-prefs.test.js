import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  DEFAULT_FAROL_PREFS,
  FAROL_OPTIONS,
  isSameFarolPrefs,
  parseFarolPrefs,
  resolveFarolVisual,
} from "../app/shared/constants/farol.ts";
import {
  DEFAULT_FAROL_PREFS as MCP_DEFAULT_FAROL_PREFS,
  FAROL_OPTIONS as MCP_FAROL_OPTIONS,
  TOOLS,
  callTool,
  describeSchema,
  parseFarolPrefs as mcpParseFarolPrefs,
  resolveFarolPrefsUpdate,
} from "../scripts/agenda-mcp.mjs";

function read(relativePath) {
  return readFileSync(resolve(process.cwd(), relativePath), "utf8");
}

test("parseFarolPrefs normaliza entrada inválida e limita o motivo", () => {
  assert.deepEqual(parseFarolPrefs(null), DEFAULT_FAROL_PREFS);
  assert.deepEqual(parseFarolPrefs(""), DEFAULT_FAROL_PREFS);
  assert.deepEqual(parseFarolPrefs("{quebrado"), DEFAULT_FAROL_PREFS);
  assert.deepEqual(parseFarolPrefs(42), DEFAULT_FAROL_PREFS);

  const parsed = parseFarolPrefs(
    JSON.stringify({
      ritmo: "rapido",
      amplitude: "alta",
      brilho: "intenso",
      motivo: "  semana cheia  ",
      updatedAt: "2026-12-29T12:00:00.000Z",
    }),
  );
  assert.deepEqual(parsed, {
    ritmo: "rapido",
    amplitude: "alta",
    brilho: "intenso",
    motivo: "semana cheia",
    updatedAt: "2026-12-29T12:00:00.000Z",
  });

  const fallback = parseFarolPrefs({
    ritmo: "turbo",
    amplitude: "gigante",
    brilho: "explosivo",
    motivo: "x".repeat(400),
  });
  assert.equal(fallback.ritmo, DEFAULT_FAROL_PREFS.ritmo);
  assert.equal(fallback.amplitude, DEFAULT_FAROL_PREFS.amplitude);
  assert.equal(fallback.brilho, DEFAULT_FAROL_PREFS.brilho);
  assert.equal(fallback.motivo.length, 280);
});

test("resolveFarolVisual padrão reproduz a animação original", () => {
  const style = resolveFarolVisual(DEFAULT_FAROL_PREFS);
  assert.equal(style["--panel-beacon-pulse-duration"], "7.2s");
  assert.equal(style["--panel-beacon-sweep-duration"], "7.2s");
  assert.equal(style["--panel-beacon-glow-duration"], "7.2s");
  assert.equal(style["--panel-beacon-reflection-a-duration"], "3.6s");
  assert.equal(style["--panel-beacon-reflection-b-duration"], "2.9s");
  assert.equal(style["--panel-beacon-reflection-c-duration"], "4.1s");
  assert.equal(style["--panel-beacon-sweep-angle"], "4deg");
  assert.equal(style["--panel-beacon-sweep-angle-mid"], "1.5deg");
  assert.equal(style["--panel-beacon-sweep-angle-neg"], "-4deg");
  assert.equal(style["--panel-beacon-sweep-angle-neg-mid"], "-1.5deg");
  assert.equal(style["--panel-beacon-sweep-expand"], "1.16");
  assert.equal(style["--panel-beacon-sweep-mid"], "0.68");
  assert.equal(style["--panel-beacon-sweep-collapse"], "0.18");
  assert.equal(style["--panel-beacon-sweep-return"], "0.64");
  assert.equal(style["--panel-beacon-pulse-min"], "0.88");
  assert.equal(style["--panel-beacon-pulse-max"], "1.08");
  assert.equal(style["--panel-beacon-glow-min"], "0.86");
  assert.equal(style["--panel-beacon-glow-max"], "1.12");
  assert.equal(style["--panel-beacon-reflection-min"], "0.72");
  assert.equal(style["--panel-beacon-reflection-max"], "1.12");
  assert.equal(style["--panel-beacon-intensity"], "1");
});

test("ritmo, amplitude e brilho mudam as variáveis do farol", () => {
  const lento = resolveFarolVisual({ ...DEFAULT_FAROL_PREFS, ritmo: "lento" });
  const rapido = resolveFarolVisual({ ...DEFAULT_FAROL_PREFS, ritmo: "rapido" });
  assert.equal(lento["--panel-beacon-pulse-duration"], "10.44s");
  assert.equal(rapido["--panel-beacon-pulse-duration"], "4.896s");

  const baixa = resolveFarolVisual({ ...DEFAULT_FAROL_PREFS, amplitude: "baixa" });
  const alta = resolveFarolVisual({ ...DEFAULT_FAROL_PREFS, amplitude: "alta" });
  assert.equal(baixa["--panel-beacon-sweep-angle"], "2.2deg");
  assert.equal(alta["--panel-beacon-sweep-angle"], "6deg");
  assert.equal(alta["--panel-beacon-sweep-expand"], "1.24");
  assert.equal(alta["--panel-beacon-sweep-collapse"], "0.04");

  const suave = resolveFarolVisual({ ...DEFAULT_FAROL_PREFS, brilho: "suave" });
  const intenso = resolveFarolVisual({ ...DEFAULT_FAROL_PREFS, brilho: "intenso" });
  assert.equal(suave["--panel-beacon-intensity"], "0.6");
  assert.equal(intenso["--panel-beacon-intensity"], "1.65");

  assert.equal(
    isSameFarolPrefs(parseFarolPrefs(DEFAULT_FAROL_PREFS), { ...DEFAULT_FAROL_PREFS }),
    true,
  );
  assert.equal(
    isSameFarolPrefs(parseFarolPrefs(DEFAULT_FAROL_PREFS), {
      ...DEFAULT_FAROL_PREFS,
      amplitude: "alta",
    }),
    false,
  );
});

test("app liga as preferências do farol ao painel e à arte", () => {
  const uiContext = read("app/features/settings/store/uiContext.tsx");
  assert.match(uiContext, /farolPrefsRemote\.load/);
  assert.match(uiContext, /FAROL_PREFS_STORAGE_KEY/);
  assert.match(uiContext, /setFarolPrefs/);

  const greeting = read("app/routes/painel/PanelGreeting.tsx");
  assert.match(greeting, /useFarolPrefs\(\)/);
  assert.match(greeting, /farolPrefs=\{farolPrefs\}/);

  const art = read("app/routes/painel/PanelGreetingArt.tsx");
  assert.match(art, /resolveFarolVisual\(farolPrefs\)/);
  assert.match(art, /style=\{farolStyle\}/);

  const css = read("app/styles/painel.css");
  for (const token of [
    "--panel-beacon-pulse-duration",
    "--panel-beacon-sweep-duration",
    "--panel-beacon-glow-duration",
    "--panel-beacon-reflection-a-duration",
    "--panel-beacon-sweep-angle",
    "--panel-beacon-intensity",
  ]) {
    assert.match(css, new RegExp(token), `CSS não usa ${token}`);
  }
});

test("MCP expõe agenda_farol e agenda_set_farol com validação de opções", () => {
  assert.deepEqual(FAROL_OPTIONS, MCP_FAROL_OPTIONS);
  assert.deepEqual(DEFAULT_FAROL_PREFS, MCP_DEFAULT_FAROL_PREFS);

  const toolNames = TOOLS.map((tool) => tool.name);
  assert.ok(toolNames.includes("agenda_farol"));
  assert.ok(toolNames.includes("agenda_set_farol"));

  const schema = describeSchema("profiles");
  assert.ok(schema.columns.includes("farol_prefs"));
  assert.ok(!schema.writable.includes("farol_prefs"));
  assert.match(schema.notes, /agenda_set_farol/);

  const next = resolveFarolPrefsUpdate(
    { ritmo: "lento", amplitude: "baixa", brilho: "suave", motivo: "antes" },
    { ritmo: "rapido", motivo: "  foco total  " },
    "2026-12-29T15:00:00.000Z",
  );
  assert.deepEqual(next, {
    ritmo: "rapido",
    amplitude: "baixa",
    brilho: "suave",
    motivo: "foco total",
    updatedAt: "2026-12-29T15:00:00.000Z",
  });
  assert.deepEqual(mcpParseFarolPrefs(next), next);

  assert.throws(
    () => resolveFarolPrefsUpdate(DEFAULT_FAROL_PREFS, {}),
    /Informe ao menos um campo/,
  );
  assert.throws(
    () => resolveFarolPrefsUpdate(DEFAULT_FAROL_PREFS, { ritmo: "turbo" }),
    /Valor inválido para ritmo/,
  );
  assert.throws(
    () => resolveFarolPrefsUpdate(DEFAULT_FAROL_PREFS, { amplitude: "gigante" }),
    /Valor inválido para amplitude/,
  );
  assert.throws(
    () => resolveFarolPrefsUpdate(DEFAULT_FAROL_PREFS, { brilho: "explosivo" }),
    /Valor inválido para brilho/,
  );
});

test("agenda_set_farol faz dry_run sem rede e exige confirm na escrita", async () => {
  const preview = await callTool("agenda_set_farol", {
    dry_run: true,
    ritmo: "rapido",
    amplitude: "alta",
    brilho: "intenso",
    motivo: "ritmo bom",
  });
  assert.equal(preview.dry_run, true);
  assert.equal(preview.table, "profiles");
  assert.equal(preview.farol_prefs.ritmo, "rapido");
  assert.equal(preview.farol_prefs.amplitude, "alta");
  assert.equal(preview.farol_prefs.brilho, "intenso");
  assert.equal(preview.farol_prefs.motivo, "ritmo bom");
  assert.equal(typeof preview.farol_prefs.updatedAt, "string");

  await assert.rejects(
    () => callTool("agenda_set_farol", { ritmo: "lento", confirm: false }),
    /Confirmação necessária/,
  );
  await assert.rejects(
    () => callTool("agenda_set_farol", { confirm: true }),
    /Informe ao menos um campo/,
  );
});
