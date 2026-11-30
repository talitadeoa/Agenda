import test from "node:test";
import assert from "node:assert/strict";

import {
  initialFabPressState,
  reduceFabPress,
} from "../app/shared/utils/fabPress.ts";

function run(events) {
  let state = initialFabPressState;
  const actions = [];
  for (const event of events) {
    const result = reduceFabPress(state, event);
    state = result.state;
    actions.push(result.action);
  }
  return { state, actions };
}

test("toque simples continua sendo a ação primária", () => {
  const { actions } = run([
    { type: "down" },
    { type: "up" },
    { type: "click" },
  ]);

  assert.deepEqual(actions, ["none", "none", "primary"]);
});

test("a pressão longa abre o menu no ato, sem depender do pointerup", () => {
  const { actions } = run([
    { type: "down" },
    { type: "longPress" },
  ]);

  assert.deepEqual(actions, ["none", "openMenu"]);
});

test("pressão longa abre o menu e o click atrasado não fecha", () => {
  const { actions } = run([
    { type: "down" },
    { type: "longPress" },
    { type: "up" },
    { type: "click" },
  ]);

  assert.deepEqual(actions, ["none", "openMenu", "none", "none"]);
});

test("pointerleave entre o up e o click não quebra o toque longo", () => {
  const { actions } = run([
    { type: "down" },
    { type: "longPress" },
    { type: "up" },
    { type: "cancel" },
    { type: "click" },
  ]);

  assert.deepEqual(actions, ["none", "openMenu", "none", "none", "none"]);
});

test("pointercancel antes do pointerup não impede o menu", () => {
  const { actions } = run([
    { type: "down" },
    { type: "longPress" },
    { type: "cancel" },
    { type: "click" },
  ]);

  assert.deepEqual(actions, ["none", "openMenu", "none", "none"]);
});

test("pointercancel no meio da pressão não abre o menu", () => {
  const { actions } = run([
    { type: "down" },
    { type: "cancel" },
    { type: "click" },
  ]);

  assert.deepEqual(actions, ["none", "none", "primary"]);
});

test("click atrasado do toque longo é descartado uma única vez", () => {
  const { actions } = run([
    { type: "down" },
    { type: "longPress" },
    { type: "up" },
    { type: "click" },
    { type: "down" },
    { type: "up" },
    { type: "click" },
  ]);

  assert.deepEqual(actions, [
    "none",
    "openMenu",
    "none",
    "none",
    "none",
    "none",
    "primary",
  ]);
});

test("arrastar o dedo antes do tempo cancela e o toque vira ação primária", () => {
  const { actions } = run([
    { type: "down" },
    { type: "cancel" },
    { type: "up" },
    { type: "click" },
  ]);

  assert.deepEqual(actions, ["none", "none", "none", "primary"]);
});

test("sem click depois do toque longo, o próximo toque ainda funciona", () => {
  const { actions } = run([
    { type: "down" },
    { type: "longPress" },
    { type: "up" },
    { type: "down" },
    { type: "up" },
    { type: "click" },
  ]);

  assert.deepEqual(actions, [
    "none",
    "openMenu",
    "none",
    "none",
    "none",
    "primary",
  ]);
});

test("pressão longa repetida no mesmo toque abre o menu uma única vez", () => {
  const { actions } = run([
    { type: "down" },
    { type: "longPress" },
    { type: "longPress" },
  ]);

  assert.deepEqual(actions, ["none", "openMenu", "none"]);
});
