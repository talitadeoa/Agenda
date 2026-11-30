/**
 * Toque longo do FAB (mobile).
 *
 * O navegador entrega os eventos em ordens diferentes conforme a plataforma e
 * pode desistir do toque no meio (pointercancel) quando o gesto vira scroll ou
 * quando o sistema assume a pressão longa. Por isso o menu abre **no instante**
 * em que a pressão longa dispara, sem depender de `pointerup`/`pointercancel`
 * chegarem em nenhuma ordem específica.
 *
 * `suppressClick` existe para o `click` atrasado que o navegador sintetiza
 * depois do toque não fechar/acionar nada; ele é consumido uma única vez e
 * resetado no próximo `down`.
 */

export interface FabPressState {
  longPressFired: boolean;
  suppressClick: boolean;
}

export const initialFabPressState: FabPressState = {
  longPressFired: false,
  suppressClick: false,
};

export type FabPressEvent =
  | { type: "down" }
  | { type: "longPress" }
  | { type: "up" }
  | { type: "cancel" }
  | { type: "click" };

/** `openMenu`: abre/fecha o menu de opções. `primary`: ação do toque simples. */
export type FabPressAction = "none" | "openMenu" | "primary";

export function reduceFabPress(
  state: FabPressState,
  event: FabPressEvent,
): { state: FabPressState; action: FabPressAction } {
  switch (event.type) {
    case "down":
      return {
        state: { longPressFired: false, suppressClick: false },
        action: "none",
      };

    case "longPress":
      if (state.longPressFired) return { state, action: "none" };
      return {
        state: { longPressFired: true, suppressClick: true },
        action: "openMenu",
      };

    // `up` e `cancel` só encerram a pressão. A decisão de abrir o menu já foi
    // tomada quando a pressão longa disparou, então a ordem (ou a ausência)
    // desses eventos não muda nada.
    case "up":
    case "cancel":
      if (!state.longPressFired) return { state, action: "none" };
      return {
        state: { ...state, longPressFired: false },
        action: "none",
      };

    case "click":
      if (state.suppressClick) {
        return { state: { ...state, suppressClick: false }, action: "none" };
      }
      return { state, action: "primary" };
  }
}
