import { useCallback, useRef, type TouchEvent as ReactTouchEvent } from "react";
import {
  shouldStartHorizontalSwipe,
  shouldTriggerOverlayBackSwipe,
} from "./gestureUtils";

interface SwipeState {
  x: number;
  y: number;
  swiping: boolean;
}

interface UsePagesShellSwipeOptions {
  onSwipeOpenPages: () => void;
}

export function usePagesShellSwipe({ onSwipeOpenPages }: UsePagesShellSwipeOptions) {
  const pagesShellTouchRef = useRef<SwipeState | null>(null);

  const handleTouchStart = useCallback((e: ReactTouchEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('button, a, input, textarea, [contenteditable="true"]')) return;
    const touch = e.touches[0];
    if (!touch) return;
    pagesShellTouchRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      swiping: false,
    };
  }, []);

  const handleTouchMove = useCallback((e: ReactTouchEvent<HTMLDivElement>) => {
    const start = pagesShellTouchRef.current;
    const touch = e.touches[0];
    if (!start || !touch) return;

    const absX = Math.abs(touch.clientX - start.x);
    const absY = Math.abs(touch.clientY - start.y);
    if (!start.swiping && shouldStartHorizontalSwipe(absX, absY)) {
      start.swiping = true;
    }
  }, []);

  const handleTouchEnd = useCallback(
    (e: ReactTouchEvent<HTMLDivElement>) => {
      const start = pagesShellTouchRef.current;
      pagesShellTouchRef.current = null;
      if (!start) return;
      const touch = e.changedTouches[0];
      if (!touch) return;

      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (
        shouldTriggerOverlayBackSwipe({
          startX: start.x,
          dx,
          dy,
          horizontalRatio: 2.2,
        })
      ) {
        onSwipeOpenPages();
      }
    },
    [onSwipeOpenPages],
  );

  return {
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
  };
}
