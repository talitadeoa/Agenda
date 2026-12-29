import test from "node:test";
import assert from "node:assert/strict";

import {
  isRemoteToAnonymousTransition,
  shouldPersistLocalFallback,
} from "../app/shared/utils/localFallback.ts";
import { selectNotesToSync } from "../app/shared/utils/syncNoteDedupe.ts";
import { testGroup } from "./helpers/test.js";

const ROUTINE_ID = "d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";

function note(id, extra = {}) {
  return { id, text: id, isCheckbox: true, completed: false, ...extra };
}

testGroup("logoff-login-sync: fallback local não grava estado da conta logo após o logoff (+2)", [
  ["fallback local não grava estado da conta logo após o logoff", () => {
  assert.equal(
    shouldPersistLocalFallback({
      isLoggedIn: false,
      isLoaded: true,
      identityChangedFromRemote: true,
      json: JSON.stringify([note("n1")]),
      previousJson: "",
    }),
    false,
  );
}],
  ["fallback local grava normalmente para usuário anônimo", () => {
  assert.equal(
    shouldPersistLocalFallback({
      isLoggedIn: false,
      isLoaded: true,
      identityChangedFromRemote: false,
      json: JSON.stringify([note("n1")]),
      previousJson: "",
    }),
    true,
  );
}],
  ["fallback local ignora logado, não carregado e snapshot repetido", () => {
  const base = {
    isLoggedIn: false,
    isLoaded: true,
    identityChangedFromRemote: false,
    json: "[]",
    previousJson: "",
  };

  assert.equal(shouldPersistLocalFallback({ ...base, isLoggedIn: true }), false);
  assert.equal(shouldPersistLocalFallback({ ...base, isLoaded: false }), false);
  assert.equal(
    shouldPersistLocalFallback({ ...base, previousJson: "[]" }),
    false,
  );
}],
]);

testGroup("logoff-login-sync: isRemoteToAnonymousTransition identifica apenas a saída da conta (+2)", [
  ["isRemoteToAnonymousTransition identifica apenas a saída da conta", () => {
  assert.equal(isRemoteToAnonymousTransition("user-1", null), true);
  assert.equal(isRemoteToAnonymousTransition("user-1", "user-2"), false);
  assert.equal(isRemoteToAnonymousTransition(null, "user-1"), false);
  assert.equal(isRemoteToAnonymousTransition(undefined, null), false);
}],
  ["selectNotesToSync descarta o que já existe no servidor por id", () => {
  const local = [note("n1"), note("n2")];
  const remote = [{ id: "n1" }];

  assert.deepEqual(
    selectNotesToSync(local, remote).map((item) => item.id),
    ["n2"],
  );
}],
  ["selectNotesToSync não recria ocorrência de rotina já existente na data", () => {
  const local = [
    note("novo-pai", { routineId: ROUTINE_ID }),
    note("novo-filho", { routineId: ROUTINE_ID, parentId: "novo-pai" }),
    note("avulsa"),
  ];
  const remote = [
    { id: "pai-antigo", routine_id: ROUTINE_ID, parent_id: null },
  ];

  assert.deepEqual(
    selectNotesToSync(local, remote).map((item) => item.id),
    ["avulsa"],
  );
}],
]);

testGroup("logoff-login-sync: selectNotesToSync mantém subtarefas apenas quando o pai é enviado (+1)", [
  ["selectNotesToSync mantém subtarefas apenas quando o pai é enviado", () => {
  const local = [
    note("pai", { routineId: ROUTINE_ID }),
    note("filha", { routineId: ROUTINE_ID, parentId: "pai" }),
    note("orfa", { parentId: "pai-ausente" }),
  ];
  const remote = [{ id: "outra-nota" }];

  assert.deepEqual(
    selectNotesToSync(local, remote).map((item) => item.id),
    ["pai", "filha"],
  );
}],
  ["selectNotesToSync remove ids repetidos e vazios do lote", () => {
  const local = [note("n1"), note("n1"), note(""), note("n2")];

  assert.deepEqual(
    selectNotesToSync(local, []).map((item) => item.id),
    ["n1", "n2"],
  );
}],
]);
