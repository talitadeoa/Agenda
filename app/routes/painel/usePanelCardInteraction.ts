import { useEffect } from "react";

const CARD_SELECTOR = "[data-panel-card]";
const ACTIVE_ATTRIBUTE = "data-panel-card-active";

function findCard(target: EventTarget | null): Element | null {
  if (!(target instanceof Element)) return null;
  return target.closest(CARD_SELECTOR);
}

function setActiveCard(next: Element | null): void {
  document
    .querySelectorAll(`${CARD_SELECTOR}[${ACTIVE_ATTRIBUTE}="true"]`)
    .forEach((card) => {
      if (card !== next) card.removeAttribute(ACTIVE_ATTRIBUTE);
    });

  if (next) next.setAttribute(ACTIVE_ATTRIBUTE, "true");
}

/**
 * Border Beam dos cards do painel: o card sob interação fica ativo enquanto o
 * usuário clica, toca ou edita algo dentro dele; clicar fora, focar outro card
 * ou sair do card limpa o efeito. Cobre desktop e mobile (inclusive Safari/iOS,
 * onde botões não recebem foco ao clique, por isso o `pointerdown`).
 */
export function usePanelCardInteraction(): void {
  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      setActiveCard(findCard(event.target));
    };

    const handleFocusIn = (event: FocusEvent) => {
      setActiveCard(findCard(event.target));
    };

    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("focusin", handleFocusIn, true);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("focusin", handleFocusIn, true);
      setActiveCard(null);
    };
  }, []);
}
