import {
  useCallback,
  useRef,
  type MouseEvent as ReactMouseEvent,
  type TouchEvent as ReactTouchEvent,
} from "react";
import { resolveCalendarSwipeAction } from "./gestureUtils";

interface UseCalendarSwipeOptions {
  onSwipePrevious: () => void;
  onSwipeNext: () => void;
  minDistance?: number;
}

const CLICK_SUPPRESS_MS = 350;

export function useCalendarSwipe({
  onSwipePrevious,
  onSwipeNext,
  minDistance = 50,
}: UseCalendarSwipeOptions) {
  const startRef = useRef<{ x: number; y: number } | null>(null);
  const suppressClickUntilRef = useRef(0);

  const handleTouchStart = useCallback((e: ReactTouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0];
    if (!touch) return;
    startRef.current = { x: touch.clientX, y: touch.clientY };
  }, []);

  const handleTouchEnd = useCallback(
    (e: ReactTouchEvent<HTMLDivElement>) => {
      const start = startRef.current;
      startRef.current = null;
      if (!start) return;

      const touch = e.changedTouches[0];
      if (!touch) return;

      const action = resolveCalendarSwipeAction({
        dx: touch.clientX - start.x,
        dy: touch.clientY - start.y,
        minDistance,
      });
      if (!action) return;

      suppressClickUntilRef.current = Date.now() + CLICK_SUPPRESS_MS;
      if (action === "next") onSwipeNext();
      else onSwipePrevious();
    },
    [minDistance, onSwipeNext, onSwipePrevious],
  );

  const handleTouchCancel = useCallback(() => {
    startRef.current = null;
  }, []);

  const handleClickCapture = useCallback(
    (e: ReactMouseEvent<HTMLDivElement>) => {
      if (suppressClickUntilRef.current > Date.now()) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    [],
  );

  return {
    handleTouchStart,
    handleTouchEnd,
    handleTouchCancel,
    handleClickCapture,
  };
}
