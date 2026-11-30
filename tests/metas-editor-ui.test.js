import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

function read(relativePath) {
  return readFileSync(path.resolve(process.cwd(), relativePath), "utf8");
}

function compact(value) {
  return value.replace(/\s+/g, " ").trim();
}

test("linha de meta em edição ganha barra de conclusão explícita", () => {
  const row = read("app/components/MetasModal/MetasRow.tsx");

  assert.equal(row.includes("metas-row-editor-bar"), true, "barra de edição ausente");
  assert.equal(row.includes("metas-row-editor-done"), true, "botão Concluir ausente");

  const bar = row.slice(row.indexOf("metas-row-editor-bar"), row.indexOf("<MetaEditor"));
  assert.notEqual(bar.length, 0, "barra precisa ficar acima do MetaEditor");
  assert.equal(bar.includes("onToggleExpanded"), true, "Concluir deve recolher o editor");
  assert.equal(bar.includes("onCommitDraft"), true, "rascunho deve confirmar pelo mesmo botão");
});

test("seletor de textura mostra a textura ativa com nome e marca de seleção", () => {
  const editor = read("app/components/MetasModal/MetaEditor.tsx");

  assert.equal(editor.includes("meta-editor-label-row"), true);
  assert.equal(editor.includes("meta-editor-value"), true);
  assert.equal(editor.includes("meta-texture-check"), true);
  assert.equal(editor.includes("META_TEXTURES.find"), true, "nome da textura ativa vem da lista");
});

test("superfície de edição da meta tem contraste, separadores e foco visível", () => {
  const css = compact(read("app/styles/metas.css"));

  assert.equal(
    css.includes(
      ".metas-row-expanded { margin-top: 10px; padding: 12px; border-radius: 12px; border: 1px solid rgb(255 255 255 / 20%);",
    ),
    true,
    "painel de edição precisa de borda própria para destacar do gradiente",
  );
  assert.equal(
    css.includes(
      ".meta-editor > * + * { padding-top: 12px; border-top: 1px solid rgb(255 255 255 / 14%); }",
    ),
    true,
    "campos do editor precisam de separador",
  );
  assert.equal(
    css.includes("grid-template-columns: repeat(auto-fit, minmax(78px, 1fr));"),
    true,
    "período deve distribuir as opções em grade",
  );
  assert.equal(css.includes(".metas-row.expanded::after"), true, "linha expandida deve escurecer a textura");
  assert.equal(css.includes(".meta-editor button:focus-visible"), true, "foco visível nos controles");
});

test("no mobile os seletores da meta usam grades mais largas", () => {
  const mobile = compact(read("app/styles/mobile.css"));

  assert.equal(
    mobile.includes(
      ".metas-modal-body .meta-texture-grid { grid-template-columns: repeat(4, minmax(0, 1fr));",
    ),
    true,
    "texturas precisam de alvos maiores no mobile",
  );
  assert.equal(
    mobile.includes(
      ".metas-modal-body .meta-month-grid { grid-template-columns: repeat(4, minmax(0, 1fr));",
    ),
    true,
    "meses precisam de alvos maiores no mobile",
  );
});
