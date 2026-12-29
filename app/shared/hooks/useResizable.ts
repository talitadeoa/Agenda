import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

interface UseResizableCoreOptions {
  axis: "x" | "y";
  invert: boolean;
  min: number;
  max: number;
  defaultSize: number;
  /** Body class added while dragging (e.g. "resizing-panels"). */
  bodyClass: string;
  loadStored: () => number | null;
  saveStored: (value: number) => void;
  /** Batch size updates with requestAnimationFrame. */
  useRaf?: boolean;
  /** Capture the pointer on the divider element. */
  usePointerCapture?: boolean;
  /**
   * Segue mudanças de `defaultSize` enquanto o usuário não redimensionou e
   * não há largura salva (ex.: largura padrão calculada após medir o layout).
   */
  followDefault?: boolean;
}

interface ResizableCoreReturn {
  size: number;
  isResizing: boolean;
  startResize: (e: React.PointerEvent) => void;
  resetSize: () => void;
}

export function useResizableCore({
  axis,
  invert,
  min,
  max,
  defaultSize,
  bodyClass,
  loadStored,
  saveStored,
  useRaf = false,
  usePointerCapture = false,
  followDefault = false,
}: UseResizableCoreOptions): ResizableCoreReturn {
  const [size, setSize] = useState(defaultSize);
  const [isResizing, setIsResizing] = useState(false);
  const sizeRef = useRef(size);
  const userAdjustedRef = useRef(false);
  const startPosRef = useRef(0);
  const startSizeRef = useRef(0);
  const pendingSizeRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const moveRef = useRef<((e: PointerEvent) => void) | null>(null);
  const upRef = useRef<((e: PointerEvent) => void) | null>(null);
  const cancelRef = useRef<((e: PointerEvent) => void) | null>(null);
  const captureRef = useRef<{ target: HTMLElement; pointerId: number } | null>(
    null,
  );

  useEffect(() => {
    sizeRef.current = size;
  }, [size]);

  useEffect(() => {
    const stored = loadStored();
    if (stored !== null && stored >= min && stored <= max) {
      sizeRef.current = stored;
      setSize(stored);
    }
  }, [loadStored, min, max]);

  useLayoutEffect(() => {
    if (!followDefault || userAdjustedRef.current) return;
    if (loadStored() !== null) return;
    sizeRef.current = defaultSize;
    setSize(defaultSize);
  }, [defaultSize, followDefault, loadStored]);

  const clamp = useCallback(
    (value: number) => Math.max(min, Math.min(max, value)),
    [min, max],
  );

  const commitSize = (value: number) => {
    sizeRef.current = value;
    setSize(value);
  };

  const clearResizeState = useCallback(() => {
    if (moveRef.current) {
      document.removeEventListener("pointermove", moveRef.current);
      moveRef.current = null;
    }
    if (upRef.current) {
      document.removeEventListener("pointerup", upRef.current);
      upRef.current = null;
    }
    if (cancelRef.current) {
      document.removeEventListener("pointercancel", cancelRef.current);
      cancelRef.current = null;
    }
    if (rafRef.current !== null && typeof window !== "undefined") {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const capture = captureRef.current;
    if (
      capture?.target &&
      typeof capture.target.releasePointerCapture === "function"
    ) {
      try {
        capture.target.releasePointerCapture(capture.pointerId);
      } catch {
        // Ignore release failures if pointer capture was already dropped.
      }
    }
    captureRef.current = null;

    pendingSizeRef.current = null;
    document.body.classList.remove(bodyClass);
  }, [bodyClass]);

  useEffect(() => clearResizeState, [clearResizeState]);

  const startResize = useCallback(
    (e: React.PointerEvent) => {
      clearResizeState();
      e.preventDefault();
      e.stopPropagation();

      startPosRef.current = axis === "x" ? e.clientX : e.clientY;
      startSizeRef.current = sizeRef.current;
      userAdjustedRef.current = true;
      setIsResizing(true);
      document.body.classList.add(bodyClass);

      if (usePointerCapture) {
        const target = e.currentTarget as HTMLElement;
        target.setPointerCapture(e.pointerId);
        captureRef.current = { target, pointerId: e.pointerId };
      }

      const onMove = (moveEvent: PointerEvent) => {
        const currentPos = axis === "x" ? moveEvent.clientX : moveEvent.clientY;
        const delta = currentPos - startPosRef.current;
        const next = clamp(
          invert ? startSizeRef.current - delta : startSizeRef.current + delta,
        );
        pendingSizeRef.current = next;

        if (useRaf) {
          if (rafRef.current === null && typeof window !== "undefined") {
            rafRef.current = window.requestAnimationFrame(() => {
              rafRef.current = null;
              if (pendingSizeRef.current === null) return;
              setSize(pendingSizeRef.current);
            });
          }
        } else {
          sizeRef.current = next;
          setSize(next);
        }
      };

      const onUp = () => {
        const finalSize = pendingSizeRef.current ?? sizeRef.current;
        if (rafRef.current !== null && typeof window !== "undefined") {
          window.cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
        commitSize(finalSize);
        setIsResizing(false);
        saveStored(finalSize);
        clearResizeState();
      };

      const onCancel = () => {
        commitSize(pendingSizeRef.current ?? sizeRef.current);
        setIsResizing(false);
        clearResizeState();
      };

      moveRef.current = onMove;
      upRef.current = onUp;
      cancelRef.current = onCancel;
      document.addEventListener("pointermove", onMove);
      document.addEventListener("pointerup", onUp);
      document.addEventListener("pointercancel", onCancel);
    },
    [
      axis,
      invert,
      clamp,
      bodyClass,
      useRaf,
      usePointerCapture,
      clearResizeState,
      saveStored,
    ],
  );

  const resetSize = useCallback(() => {
    userAdjustedRef.current = false;
    commitSize(defaultSize);
    saveStored(defaultSize);
  }, [defaultSize, saveStored]);

  return { size, isResizing, startResize, resetSize };
}
