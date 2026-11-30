import {
  useCallback,
  useEffect,
  useRef,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { shouldStartHorizontalSwipe } from "./gestureUtils";
import {
  SWIPE_REVEAL_PX,
  applySwipeResistance,
  clearSwipeOffset,
  getSwipeReleaseVelocity,
  getSwipeSettleTarget,
  getSwipeStartOffset,
  pushSwipeSample,
  setSwipeOffset,
  type SwipeSample,
} from "@shared/utils/swipeOffset";
import {
  prefersReducedMotion,
  runSwipeSettle,
  type SwipeSettleHandle,
} from "@shared/utils/swipeSettle";

interface PageSwipeState {
  id: string;
  pointerId: number;
  x: number;
  y: number;
  latestOffset: number;
  startOffset: number;
  swiping: boolean;
  captured: boolean;
  row: HTMLElement | null;
  samples: SwipeSample[];
}

interface UsePageItemSwipeDeleteOptions {
  onSetSwipedPageId: (id: string | null) => void;
}

function getRowFromTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return null;
  return target.closest(".pages-mobile-sheet-item-row") as HTMLElement | null;
}

export function usePageItemSwipeDelete({
  onSetSwipedPageId,
}: UsePageItemSwipeDeleteOptions) {
  const mobileSwipePageRef = useRef<PageSwipeState | null>(null);
  const settleRef = useRef<SwipeSettleHandle | null>(null);

  const cancelSettle = useCallback(() => {
    settleRef.current?.cancel();
    settleRef.current = null;
  }, []);

  useEffect(() => () => cancelSettle(), [cancelSettle]);

  const animateTo = useCallback(
    (row: HTMLElement | null, from: number, to: number, velocity: number) => {
      cancelSettle();
      settleRef.current = runSwipeSettle({
        from,
        velocity,
        to,
        reducedMotion: prefersReducedMotion(),
        onFrame: (position) => setSwipeOffset(row, position),
        onDone: () => {
          settleRef.current = null;
          // A classe `.swiped` assume a posição final.
          clearSwipeOffset(row);
        },
      });
    },
    [cancelSettle],
  );

  const handlePointerDown = useCallback(
    (id: string, e: ReactPointerEvent<HTMLButtonElement>) => {
      if (e.pointerType !== "touch") return;
      cancelSettle();

      const row = getRowFromTarget(e.currentTarget);
      const startOffset = getSwipeStartOffset(
        Boolean(row?.classList.contains("swiped")),
      );
      row?.classList.remove("is-dragging");

      mobileSwipePageRef.current = {
        id,
        pointerId: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        latestOffset: startOffset,
        startOffset,
        swiping: false,
        captured: false,
        row,
        samples: [{ x: e.clientX, t: e.timeStamp }],
      };
      setSwipeOffset(row, startOffset);
    },
    [cancelSettle],
  );

  const handlePointerMove = useCallback(
    (id: string, e: ReactPointerEvent<HTMLButtonElement>) => {
      if (e.pointerType !== "touch") return;
      const swipe = mobileSwipePageRef.current;
      if (!swipe || swipe.id !== id || swipe.pointerId !== e.pointerId) return;

      const deltaX = e.clientX - swipe.x;
      const deltaY = e.clientY - swipe.y;
      const absX = Math.abs(deltaX);
      const absY = Math.abs(deltaY);

      if (!swipe.swiping && shouldStartHorizontalSwipe(absX, absY, 10, 1.12)) {
        swipe.swiping = true;
        swipe.row?.classList.add("is-dragging");
        if (
          !swipe.captured &&
          typeof e.currentTarget.setPointerCapture === "function"
        ) {
          e.currentTarget.setPointerCapture(e.pointerId);
          swipe.captured = true;
        }
      }

      if (!swipe.swiping || absX <= absY) return;

      e.preventDefault();
      swipe.samples = pushSwipeSample(swipe.samples, {
        x: e.clientX,
        t: e.timeStamp,
      });
      swipe.latestOffset = applySwipeResistance(swipe.startOffset + deltaX);
      setSwipeOffset(swipe.row, swipe.latestOffset);
    },
    [],
  );

  const releaseCapture = (
    swipe: PageSwipeState,
    e: ReactPointerEvent<HTMLButtonElement>,
  ) => {
    swipe.row?.classList.remove("is-dragging");
    if (
      swipe.captured &&
      typeof e.currentTarget.releasePointerCapture === "function"
    ) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handlePointerUp = useCallback(
    (id: string, e: ReactPointerEvent<HTMLButtonElement>) => {
      if (e.pointerType !== "touch") return;
      const swipe = mobileSwipePageRef.current;
      mobileSwipePageRef.current = null;
      if (!swipe || swipe.id !== id || swipe.pointerId !== e.pointerId) return;

      releaseCapture(swipe, e);
      if (!swipe.swiping) return;

      const velocity = getSwipeReleaseVelocity(swipe.samples);
      const target = getSwipeSettleTarget(swipe.latestOffset, velocity);

      animateTo(swipe.row, swipe.latestOffset, target, velocity);
      onSetSwipedPageId(target === 0 ? null : id);
    },
    [animateTo, onSetSwipedPageId],
  );

  const handlePointerCancel = useCallback(
    (id: string, e: ReactPointerEvent<HTMLButtonElement>) => {
      const swipe = mobileSwipePageRef.current;
      if (!swipe || swipe.id !== id || swipe.pointerId !== e.pointerId) return;

      mobileSwipePageRef.current = null;
      releaseCapture(swipe, e);

      const target = swipe.startOffset === 0 ? 0 : -SWIPE_REVEAL_PX;
      animateTo(swipe.row, swipe.latestOffset, target, 0);
      onSetSwipedPageId(target === 0 ? null : id);
    },
    [animateTo, onSetSwipedPageId],
  );

  return {
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handlePointerCancel,
  };
}
