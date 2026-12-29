import { useCallback } from "react";
import { useResizableCore } from "./useResizable";

const STORAGE_KEY = "Agenda_panel_sizes";

interface PanelConfig {
  /** Unique key for this panel divider */
  key: string;
  /** Default width in pixels */
  defaultWidth: number;
  /** Minimum width in pixels */
  minWidth: number;
  /** Maximum width in pixels */
  maxWidth: number;
  /** Which side the panel is on (affects drag direction) */
  side: "left" | "right";
  /** Segue mudanças de `defaultWidth` enquanto não há largura salva/ajustada. */
  followDefault?: boolean;
}

interface UseResizablePanelReturn {
  /** Current panel width in pixels */
  width: number;
  /** Whether the panel is currently being resized */
  isResizing: boolean;
  /** Handler for mouse/pointer down on the divider */
  startResize: (e: React.PointerEvent) => void;
  /** Reset to default width */
  resetWidth: () => void;
}

function loadSavedSizes(): Record<string, number> {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : {};
  } catch {
    return {};
  }
}

function savePanelSize(key: string, width: number) {
  try {
    const sizes = loadSavedSizes();
    sizes[key] = width;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sizes));
  } catch {
    // ignore
  }
}

export function useResizablePanel(config: PanelConfig): UseResizablePanelReturn {
  const { key, defaultWidth, minWidth, maxWidth, side, followDefault } = config;

  const loadStored = useCallback(() => {
    const value = loadSavedSizes()[key];
    return typeof value === "number" ? value : null;
  }, [key]);

  const saveStored = useCallback(
    (value: number) => savePanelSize(key, value),
    [key],
  );

  const { size, isResizing, startResize, resetSize } = useResizableCore({
    axis: "x",
    invert: side === "right",
    min: minWidth,
    max: maxWidth,
    defaultSize: defaultWidth,
    bodyClass: "resizing-panels",
    loadStored,
    saveStored,
    useRaf: true,
    usePointerCapture: true,
    followDefault,
  });

  return { width: size, isResizing, startResize, resetWidth: resetSize };
}
