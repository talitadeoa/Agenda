import { useCallback } from "react";
import { useResizableCore } from "./useResizable";

interface UseResizableHeightOptions {
  storageKey: string;
  defaultHeight: number;
  minHeight: number;
  maxHeight: number;
  /** When true, dragging down decreases the height (panel sits below the divider). */
  invert?: boolean;
}

interface UseResizableHeightReturn {
  height: number;
  isResizing: boolean;
  startResize: (e: React.PointerEvent) => void;
  resetHeight: () => void;
}

export function useResizableHeight({
  storageKey,
  defaultHeight,
  minHeight,
  maxHeight,
  invert = false,
}: UseResizableHeightOptions): UseResizableHeightReturn {
  const loadStored = useCallback(() => {
    try {
      const stored = Number(localStorage.getItem(storageKey));
      return Number.isFinite(stored) ? stored : null;
    } catch {
      return null;
    }
  }, [storageKey]);

  const saveStored = useCallback(
    (value: number) => {
      try {
        localStorage.setItem(storageKey, String(value));
      } catch {
        // ignore storage failures
      }
    },
    [storageKey],
  );

  const { size, isResizing, startResize, resetSize } = useResizableCore({
    axis: "y",
    invert,
    min: minHeight,
    max: maxHeight,
    defaultSize: defaultHeight,
    bodyClass: "resizing-rows",
    loadStored,
    saveStored,
  });

  return { height: size, isResizing, startResize, resetHeight: resetSize };
}
