import { useCallback, useRef, type TouchEvent as ReactTouchEvent } from "react";

interface UseDatePillSwipeOptions {
  onSwipePrevious: () => void;
  onSwipeNext: () => void;
  minDistance?: number;
}

export function useDatePillSwipe<
  T extends HTMLElement = HTMLButtonElement,
>({
  onSwipePrevious,
  onSwipeNext,
  minDistance = 50,
}: UseDatePillSwipeOptions) {
  const startXRef = useRef<number | null>(null);

  const handleTouchStart = useCallback((e: ReactTouchEvent<T>) => {
    const touch = e.touches[0];
    if (!touch) return;
    startXRef.current = touch.clientX;
  }, []);

  const handleTouchMove = useCallback(
    (e: ReactTouchEvent<T>) => {
      const startX = startXRef.current;
      if (startX === null) return;
      const touch = e.touches[0];
      if (!touch) return;

      const diff = startX - touch.clientX;
      if (Math.abs(diff) <= minDistance) return;

      if (diff > 0) {
        onSwipeNext();
      } else {
        onSwipePrevious();
      }
      startXRef.current = null;
    },
    [minDistance, onSwipeNext, onSwipePrevious],
  );

  const handleTouchEnd = useCallback(() => {
    startXRef.current = null;
  }, []);

  return {
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
  };
}
