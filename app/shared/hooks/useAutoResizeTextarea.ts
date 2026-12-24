import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import type { RefObject } from "react";

/**
 * Ajusta a altura do textarea ao conteúdo, sem barra interna.
 *
 * O CSS define `min-height` (área mínima confortável) e o hook só cresce a
 * partir daí. Recalcula quando o texto muda e quando a largura disponível
 * muda (ex.: arrastar o divisor da lista lateral).
 */
export function useAutoResizeTextarea(
  value: string,
): RefObject<HTMLTextAreaElement | null> {
  const ref = useRef<HTMLTextAreaElement>(null);

  const resize = useCallback(() => {
    const element = ref.current;
    if (!element) return;

    element.style.height = "auto";
    element.style.height = `${element.scrollHeight}px`;
  }, []);

  useLayoutEffect(() => {
    resize();
  }, [resize, value]);

  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === "undefined") return;

    let lastWidth = element.clientWidth;
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? element.clientWidth;
      if (Math.abs(width - lastWidth) < 1) return;
      lastWidth = width;
      resize();
    });

    observer.observe(element);
    return () => observer.disconnect();
  }, [resize]);

  return ref;
}
