import {
  useCallback,
  useEffect,
  useRef,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  getBacklogRatioFromDrag,
  getBacklogSnapPoint,
  shouldCloseBacklogFromFlick,
} from "./gestureUtils";
import {
  getSwipeReleaseVelocity,
  pushSwipeSample,
  type SwipeSample,
} from "@shared/utils/swipeOffset";
import {
  prefersReducedMotion,
  runSwipeSettle,
  type SwipeSettleHandle,
} from "@shared/utils/swipeSettle";

interface UseBacklogDragOptions {
  backlogRatio: number;
  minRatio: number;
  maxRatio: number;
  onOpenBacklog: () => void;
  onCloseBacklog: () => void;
  onSetBacklogRatio: (ratio: number) => void;
}

export function useBacklogDrag({
  backlogRatio,
  minRatio,
  maxRatio,
  onOpenBacklog,
  onCloseBacklog,
  onSetBacklogRatio,
}: UseBacklogDragOptions) {
  const ratioRef = useRef(backlogRatio);
  const dragAnimationFrameRef = useRef<number | null>(null);
  const settleRef = useRef<SwipeSettleHandle | null>(null);
  const backlogDragMoveHandlerRef = useRef<((event: PointerEvent) => void) | null>(null);
  const backlogDragUpHandlerRef = useRef<((event: PointerEvent) => void) | null>(null);
  const backlogDragCancelHandlerRef = useRef<((event: PointerEvent) => void) | null>(null);

  useEffect(() => {
    ratioRef.current = backlogRatio;
  }, [backlogRatio]);

  const cancelSettle = useCallback(() => {
    settleRef.current?.cancel();
    settleRef.current = null;
  }, []);

  const clearDragListeners = useCallback(() => {
    if (typeof window === "undefined") return;

    if (backlogDragMoveHandlerRef.current) {
      window.removeEventListener("pointermove", backlogDragMoveHandlerRef.current);
      backlogDragMoveHandlerRef.current = null;
    }
    if (backlogDragUpHandlerRef.current) {
      window.removeEventListener("pointerup", backlogDragUpHandlerRef.current);
      backlogDragUpHandlerRef.current = null;
    }
    if (backlogDragCancelHandlerRef.current) {
      window.removeEventListener("pointercancel", backlogDragCancelHandlerRef.current);
      backlogDragCancelHandlerRef.current = null;
    }
    if (dragAnimationFrameRef.current !== null) {
      window.cancelAnimationFrame(dragAnimationFrameRef.current);
      dragAnimationFrameRef.current = null;
    }
  }, []);

  useEffect(
    () => () => {
      clearDragListeners();
      cancelSettle();
    },
    [clearDragListeners, cancelSettle],
  );

  /**
   * Soltura do painel: mesma mola do swipe, em px, convertida de volta para a
   * razão que define a altura. Interrompível por um novo toque no handle.
   */
  const settleRatio = useCallback(
    (fromRatio: number, toRatio: number, velocityRatio: number) => {
      cancelSettle();
      const viewport = window.innerHeight || 1;

      settleRef.current = runSwipeSettle({
        from: fromRatio * viewport,
        velocity: velocityRatio * viewport,
        to: toRatio * viewport,
        reducedMotion: prefersReducedMotion(),
        onFrame: (position) => {
          const ratio = position / viewport;
          ratioRef.current = ratio;
          onSetBacklogRatio(ratio);
        },
        onDone: () => {
          settleRef.current = null;
          ratioRef.current = toRatio;
          onSetBacklogRatio(toRatio);
        },
      });
    },
    [cancelSettle, onSetBacklogRatio],
  );

  const handlePointerDown = useCallback(
    (e: ReactPointerEvent) => {
      clearDragListeners();
      cancelSettle();
      onOpenBacklog();

      const startY = e.clientY;
      const startRatio = ratioRef.current;
      let samples: SwipeSample[] = [{ x: startY, t: e.timeStamp }];
      let latestRatio = startRatio;
      let pendingRatio = startRatio;

      const handleMove = (moveEvent: PointerEvent) => {
        const newRatio = getBacklogRatioFromDrag({
          startRatio,
          startY,
          currentY: moveEvent.clientY,
          viewportHeight: window.innerHeight,
          minRatio,
          maxRatio,
        });
        samples = pushSwipeSample(samples, {
          x: moveEvent.clientY,
          t: moveEvent.timeStamp,
        });
        latestRatio = newRatio;
        pendingRatio = newRatio;
        ratioRef.current = newRatio;

        if (dragAnimationFrameRef.current === null) {
          dragAnimationFrameRef.current = window.requestAnimationFrame(() => {
            dragAnimationFrameRef.current = null;
            onSetBacklogRatio(pendingRatio);
          });
        }
      };

      const finish = (endY: number, cancelled: boolean) => {
        clearDragListeners();

        if (cancelled) {
          settleRatio(ratioRef.current, startRatio, 0);
          return;
        }

        const dragDownDistance = endY - startY;
        const downVelocity = getSwipeReleaseVelocity(samples);

        if (
          shouldCloseBacklogFromFlick({
            dragDownDistance,
            latestRatio,
            minRatio,
            velocity: downVelocity,
          })
        ) {
          onCloseBacklog();
          return;
        }

        settleRatio(
          latestRatio,
          getBacklogSnapPoint(latestRatio, minRatio, maxRatio),
          -downVelocity / (window.innerHeight || 1),
        );
      };

      const handleUp = (upEvent: PointerEvent) => {
        finish(upEvent.clientY, false);
      };

      const handleCancel = () => {
        finish(startY, true);
      };

      backlogDragMoveHandlerRef.current = handleMove;
      backlogDragUpHandlerRef.current = handleUp;
      backlogDragCancelHandlerRef.current = handleCancel;
      window.addEventListener("pointermove", handleMove, { passive: true });
      window.addEventListener("pointerup", handleUp, { passive: true });
      window.addEventListener("pointercancel", handleCancel, { passive: true });
    },
    [
      cancelSettle,
      clearDragListeners,
      minRatio,
      maxRatio,
      onOpenBacklog,
      onCloseBacklog,
      onSetBacklogRatio,
      settleRatio,
    ],
  );

  return {
    clearDragListeners,
    handlePointerDown,
  };
}
