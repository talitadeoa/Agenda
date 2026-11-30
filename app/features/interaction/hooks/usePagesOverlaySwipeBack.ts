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

interface UsePagesOverlaySwipeBackOptions {
  onClose: () => void;
  onBack?: () => void;
}

export function usePagesOverlaySwipeBack({
  onClose,
  onBack,
}: UsePagesOverlaySwipeBackOptions) {
  const overlayTouchRef = useRef<SwipeState | null>(null);
  const overlaySwipedRef = useRef(false);

  const handleTouchStart = useCallback((e: ReactTouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0];
    if (!touch) return;
    overlayTouchRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      swiping: false,
    };
    overlaySwipedRef.current = false;
  }, []);

  const handleTouchMove = useCallback((e: ReactTouchEvent<HTMLDivElement>) => {
    const start = overlayTouchRef.current;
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
      const start = overlayTouchRef.current;
      overlayTouchRef.current = null;
      if (!start) return;
      const touch = e.changedTouches[0];
      if (!touch) return;

      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (shouldTriggerOverlayBackSwipe({ startX: start.x, dx, dy })) {
        overlaySwipedRef.current = true;
        onBack?.();
      }
    },
    [onBack],
  );

  const handleClick = useCallback(() => {
    if (overlaySwipedRef.current) {
      overlaySwipedRef.current = false;
      return;
    }
    onClose();
  }, [onClose]);

  return {
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
    handleClick,
  };
}
