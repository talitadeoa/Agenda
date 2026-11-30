import { useCallback, useRef, type TouchEvent as ReactTouchEvent } from "react";
import type { InteractionSurface } from "../store";
import { shouldOpenFromEdgeSwipe } from "./gestureUtils";

interface TouchStartState {
  x: number;
  y: number;
  interactive: boolean;
  canOpenMenuFromEdge: boolean;
  target: EventTarget | null;
}

const INTERACTIVE_TARGET_SELECTOR =
  "button, a, input, textarea, select, [contenteditable='true'], .mobile-menu-drawer, .mobile-calendar-sheet, .mobile-week-sheet, .pages-mobile-sheet, .mobile-backlog-sheet, .swipe-to-delete-row, .note-block, .backlog-item";

// Notes/backlog rows cover most of the screen, but their own horizontal gesture
// only reacts to left swipes (swipe-to-delete). So the left-edge swipe that
// opens the menu can still start over them; the right-edge one cannot.
// Editable text is allowed here too (it covers most of a note) — it is skipped
// only while that same field is already focused, so editing is not hijacked.
const MENU_EDGE_BLOCKING_SELECTOR =
  "button, a, input, textarea, select, .mobile-menu-drawer, .mobile-calendar-sheet, .mobile-week-sheet, .pages-mobile-sheet, .mobile-backlog-sheet";

interface UseMobileSurfaceGesturesOptions {
  activeSurface: InteractionSurface;
  onOpenMenu: () => void;
  onOpenPages: () => void;
  onSetSurface: (surface: InteractionSurface) => void;
  onSetBacklogRatio: (ratio: number) => void;
  backlogMaxRatio: number;
}

export function useMobileSurfaceGestures({
  activeSurface,
  onOpenMenu,
  onOpenPages,
  onSetSurface,
  onSetBacklogRatio,
  backlogMaxRatio,
}: UseMobileSurfaceGesturesOptions) {
  const touchStartRef = useRef<TouchStartState | null>(null);

  const handleTouchStart = useCallback((e: ReactTouchEvent) => {
    const target = e.target as HTMLElement | null;
    const editingField = target?.closest?.('[contenteditable="true"]') ?? null;

    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      interactive: !target?.closest(INTERACTIVE_TARGET_SELECTOR),
      canOpenMenuFromEdge:
        !target?.closest(MENU_EDGE_BLOCKING_SELECTOR) &&
        editingField !== document.activeElement,
      target: e.target,
    };
  }, []);

  const handleTouchEnd = useCallback(
    (e: ReactTouchEvent) => {
      const touchStart = touchStartRef.current;
      touchStartRef.current = null;
      if (!touchStart) return;

      const calendarSheetOpen = activeSurface === "calendar";
      const blockingSheetOpen =
        activeSurface === "menu" ||
        activeSurface === "pages" ||
        activeSurface === "week";
      if (blockingSheetOpen) return;

      const touch = e.changedTouches[0];
      if (!touch) return;

      const deltaX = touch.clientX - touchStart.x;
      const deltaY = touch.clientY - touchStart.y;
      const absX = Math.abs(deltaX);
      const absY = Math.abs(deltaY);

      const viewportHeight =
        typeof window === "undefined" ? 1 : window.innerHeight || 1;
      const startNearBottom = touchStart.y > viewportHeight * 0.72;
      const verticalGesture = absY > absX * 1.15;
      const openDistance = -48;
      const closeDistance = 44;

      const target = touchStart.target as HTMLElement | null;
      const isBacklogHandleGesture = Boolean(
        target?.closest(".mobile-backlog-sheet-header, .mobile-backlog-handle"),
      );
      const backlogBody = target?.closest(".mobile-backlog-sheet-body") as HTMLElement | null;
      const isBacklogOpen = activeSurface === "backlog";
      const canCloseFromBacklogBody = Boolean(
        isBacklogOpen &&
          backlogBody &&
          backlogBody.scrollTop <= 2 &&
          verticalGesture &&
          deltaY > closeDistance,
      );
      const allowInteractiveBacklogOpen =
        !isBacklogOpen && calendarSheetOpen && startNearBottom;

      // Horizontal swipe navigation uses inner side-zones to avoid browser edge-swipe.
      if (!isBacklogOpen) {
        const viewportWidth =
          typeof window === "undefined" ? 1 : window.innerWidth || 1;

        if (
          touchStart.canOpenMenuFromEdge &&
          shouldOpenFromEdgeSwipe({
            startX: touchStart.x,
            dx: deltaX,
            dy: deltaY,
            viewportWidth,
            from: "left",
          })
        ) {
          onOpenMenu();
          return;
        }

        if (
          touchStart.interactive &&
          shouldOpenFromEdgeSwipe({
            startX: touchStart.x,
            dx: deltaX,
            dy: deltaY,
            viewportWidth,
            from: "right",
          })
        ) {
          onOpenPages();
          return;
        }
      }

      if (
        !touchStart.interactive &&
        !(isBacklogOpen && isBacklogHandleGesture) &&
        !canCloseFromBacklogBody &&
        !allowInteractiveBacklogOpen
      ) {
        return;
      }

      if (!isBacklogOpen && startNearBottom && verticalGesture && deltaY < openDistance) {
        onSetSurface("backlog");
        return;
      }

      if (isBacklogOpen && !isBacklogHandleGesture && !canCloseFromBacklogBody) return;

      if (isBacklogOpen && verticalGesture && deltaY > closeDistance) {
        onSetSurface(null);
        return;
      }

      if (isBacklogOpen && verticalGesture && deltaY < openDistance) {
        onSetBacklogRatio(backlogMaxRatio);
      }
    },
    [
      activeSurface,
      onOpenMenu,
      onOpenPages,
      onSetSurface,
      onSetBacklogRatio,
      backlogMaxRatio,
    ],
  );

  return {
    handleTouchStart,
    handleTouchEnd,
  };
}
