import type { PointerEvent } from "react";

interface ResizeDividerProps {
  /** Orientation: vertical divider between horizontal panels, or horizontal between stacked panels */
  orientation?: "vertical" | "horizontal";
  /** Pointer down handler from useResizablePanel */
  onPointerDown: (e: PointerEvent) => void;
  /** Whether the panel is currently being resized */
  isResizing?: boolean;
  /** Double-click handler to reset size */
  onDoubleClick?: () => void;
}

/**
 * A thin draggable divider between resizable panels.
 * Shows a subtle line that highlights on hover/drag.
 */
export function ResizeDivider({
  orientation = "vertical",
  onPointerDown,
  isResizing = false,
  onDoubleClick,
}: ResizeDividerProps) {
  const isVertical = orientation === "vertical";

  return (
    <div
      className={`resize-divider ${isVertical ? "resize-divider-vertical" : "resize-divider-horizontal"} ${isResizing ? "resizing" : ""}`}
      onPointerDown={onPointerDown}
      onDoubleClick={onDoubleClick}
      role="separator"
      aria-orientation={isVertical ? "vertical" : "horizontal"}
      aria-label="Arrastar para redimensionar"
      title="Arrastar para redimensionar · Duplo-clique para resetar"
    >
      <div className="resize-divider-handle" />
    </div>
  );
}
