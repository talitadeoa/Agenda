import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";

interface UseDragReorderOptions {
  onReorder: (fromId: string, toId: string) => void;
  holdMs?: number;
}

interface UseDragReorderReturn {
  draggingId: string | null;
  overId: string | null;
  startPress: (e: ReactPointerEvent<HTMLElement>, id: string) => void;
}

const REORDER_ROW_ATTR = "data-reorder-id";
const ARM_TOLERANCE = 8;
const INTERACTIVE_SELECTOR = "button, input, select, textarea, a";

export function useDragReorder({
  onReorder,
  holdMs = 420,
}: UseDragReorderOptions): UseDragReorderReturn {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const draggingRef = useRef<string | null>(null);
  const overRef = useRef<string | null>(null);
  const armCleanupRef = useRef<(() => void) | null>(null);
  const dragCleanupRef = useRef<(() => void) | null>(null);

  const cleanup = useCallback(() => {
    armCleanupRef.current?.();
    dragCleanupRef.current?.();
  }, []);

  useEffect(() => cleanup, [cleanup]);

  const updateOver = useCallback((x: number, y: number) => {
    const element = document.elementFromPoint(x, y) as HTMLElement | null;
    const row = element?.closest(`[${REORDER_ROW_ATTR}]`) as HTMLElement | null;
    const nextId = row?.getAttribute(REORDER_ROW_ATTR);
    if (nextId && nextId !== overRef.current) {
      overRef.current = nextId;
      setOverId(nextId);
    }
  }, []);

  const beginDrag = useCallback(
    (id: string) => {
      draggingRef.current = id;
      overRef.current = id;
      setDraggingId(id);
      setOverId(id);
      document.body.classList.add("reordering-list");
      window.getSelection?.()?.removeAllRanges();

      const handlePointerMove = (ev: PointerEvent) => {
        updateOver(ev.clientX, ev.clientY);
      };

      const handleTouchMove = (ev: TouchEvent) => {
        if (ev.cancelable) ev.preventDefault();
        const touch = ev.touches[0];
        if (touch) updateOver(touch.clientX, touch.clientY);
      };

      const finish = () => {
        if (!draggingRef.current) return;
        const from = draggingRef.current;
        const to = overRef.current;
        cleanup();
        draggingRef.current = null;
        overRef.current = null;
        setDraggingId(null);
        setOverId(null);
        document.body.classList.remove("reordering-list");
        if (from && to && from !== to) onReorder(from, to);
      };

      document.addEventListener("pointermove", handlePointerMove);
      document.addEventListener("touchmove", handleTouchMove, { passive: false });
      document.addEventListener("pointerup", finish);
      document.addEventListener("touchend", finish);
      document.addEventListener("touchcancel", finish);
      document.addEventListener("mouseup", finish);

      dragCleanupRef.current = () => {
        document.removeEventListener("pointermove", handlePointerMove);
        document.removeEventListener("touchmove", handleTouchMove);
        document.removeEventListener("pointerup", finish);
        document.removeEventListener("touchend", finish);
        document.removeEventListener("touchcancel", finish);
        document.removeEventListener("mouseup", finish);
        dragCleanupRef.current = null;
      };
    },
    [cleanup, onReorder, updateOver],
  );

  const startPress = useCallback(
    (e: ReactPointerEvent<HTMLElement>, id: string) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest(INTERACTIVE_SELECTOR)) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;

      cleanup();

      const startX = e.clientX;
      const startY = e.clientY;
      let timer: ReturnType<typeof setTimeout> | null = null;

      const cancelArm = () => {
        if (timer !== null) {
          clearTimeout(timer);
          timer = null;
        }
        document.removeEventListener("pointermove", armMove);
        document.removeEventListener("pointerup", cancelArm);
        document.removeEventListener("pointercancel", cancelArm);
        if (armCleanupRef.current === cancelArm) armCleanupRef.current = null;
      };

      const armMove = (ev: PointerEvent) => {
        if (
          Math.abs(ev.clientX - startX) > ARM_TOLERANCE ||
          Math.abs(ev.clientY - startY) > ARM_TOLERANCE
        ) {
          cancelArm();
        }
      };

      armCleanupRef.current = cancelArm;

      timer = setTimeout(() => {
        cancelArm();
        beginDrag(id);
      }, holdMs);

      document.addEventListener("pointermove", armMove);
      document.addEventListener("pointerup", cancelArm);
      document.addEventListener("pointercancel", cancelArm);
    },
    [cleanup, beginDrag, holdMs],
  );

  return { draggingId, overId, startPress };
}
