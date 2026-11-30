export { shouldShowGoToToday } from "@shared/utils/dateUtils";

interface CreateDoubleTapActionHandlerParams {
  onSingleTap: () => void;
  onDoubleTap: () => void;
  thresholdMs?: number;
  now?: () => number;
  setTimeoutFn?: (
    callback: () => void,
    delayMs: number,
  ) => ReturnType<typeof setTimeout>;
  clearTimeoutFn?: (id: ReturnType<typeof setTimeout>) => void;
}

export function createDoubleTapActionHandler({
  onSingleTap,
  onDoubleTap,
  thresholdMs = 240,
  now = () => Date.now(),
  setTimeoutFn = (callback, delayMs) => setTimeout(callback, delayMs),
  clearTimeoutFn = (id) => clearTimeout(id),
}: CreateDoubleTapActionHandlerParams) {
  let lastTapAt = 0;
  let pendingSingleTap: ReturnType<typeof setTimeout> | null = null;

  return {
    handleTap() {
      const tapAt = now();
      if (pendingSingleTap !== null && tapAt - lastTapAt <= thresholdMs) {
        const timerId = pendingSingleTap;
        clearTimeoutFn(timerId);
        pendingSingleTap = null;
        lastTapAt = 0;
        onDoubleTap();
        return;
      }

      lastTapAt = tapAt;
      pendingSingleTap = setTimeoutFn(() => {
        pendingSingleTap = null;
        lastTapAt = 0;
        onSingleTap();
      }, thresholdMs);
    },
    cancelPendingTap() {
      if (pendingSingleTap !== null) {
        const timerId = pendingSingleTap;
        clearTimeoutFn(timerId);
      }
      pendingSingleTap = null;
      lastTapAt = 0;
    },
  };
}
