import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import {
  SWIPE_REVEAL_PX,
  applySwipeResistance,
  clearSwipeOffset,
  getSwipeReleaseVelocity,
  getSwipeSettleTarget,
  pushSwipeSample,
  setSwipeOffset,
  type SwipeSample,
} from "@shared/utils/swipeOffset";
import {
  prefersReducedMotion,
  runSwipeSettle,
  type SwipeSettleHandle,
} from "@shared/utils/swipeSettle";

interface SwipeToDeleteRowProps {
  onDelete: () => void;
  children: ReactNode;
  resetKey?: string | number | boolean;
}

interface SwipeGestureState {
  pointerId: number;
  x: number;
  y: number;
  startOffset: number;
  latestOffset: number;
  swiping: boolean;
  blocked: boolean;
  captured: boolean;
  samples: SwipeSample[];
}

const HORIZONTAL_START_PX = 12;
const HORIZONTAL_START_RATIO = 1.2;

/**
 * Wrapper genérico de swipe-to-delete para mobile.
 * Deslize para a esquerda para revelar o botão de exclusão.
 * Funciona tanto para NoteBlock quanto para BacklogItem.
 */
export function SwipeToDeleteRow({
  onDelete,
  children,
  resetKey,
}: SwipeToDeleteRowProps) {
  const [swiped, setSwiped] = useState(false);
  const rowRef = useRef<HTMLDivElement | null>(null);
  const offsetRef = useRef(0);
  const gestureRef = useRef<SwipeGestureState | null>(null);
  const settleRef = useRef<SwipeSettleHandle | null>(null);
  const suppressClickUntilRef = useRef(0);

  const applyOffset = useCallback((offset: number) => {
    offsetRef.current = offset;
    setSwipeOffset(rowRef.current, offset);
  }, []);

  const cancelSettle = useCallback(() => {
    settleRef.current?.cancel();
    settleRef.current = null;
  }, []);

  const settleTo = useCallback(
    (target: number, velocity: number) => {
      cancelSettle();
      // A camada de transform só existe com `is-sliding`/`swiped`; manter a
      // classe durante a soltura garante que o quadro atual continua desenhado.
      rowRef.current?.classList.add("is-sliding");
      // Fixa a posição atual inline antes de mexer na classe: assim a troca de
      // `--swipe-x` no CSS não aparece como um pulo de um frame.
      applyOffset(offsetRef.current);
      setSwiped(target !== 0);
      settleRef.current = runSwipeSettle({
        from: offsetRef.current,
        velocity,
        to: target,
        reducedMotion: prefersReducedMotion(),
        onFrame: applyOffset,
        onDone: () => {
          settleRef.current = null;
          offsetRef.current = target;
          // A classe `.swiped` assume a posição final; soltar o inline evita
          // que um tap de fechar fique preso no valor do arrasto.
          clearSwipeOffset(rowRef.current);
          // Sem deslocamento a linha volta a ser conteúdo normal (sem
          // camada de composição), senão o teclado em mobile não abre ao
          // tocar no texto da nota.
          if (target === 0) rowRef.current?.classList.remove("is-sliding");
        },
      });
    },
    [applyOffset, cancelSettle],
  );

  const reset = useCallback(() => {
    cancelSettle();
    gestureRef.current = null;
    setSwiped(false);
    offsetRef.current = 0;
    rowRef.current?.classList.remove("is-dragging", "is-sliding");
    clearSwipeOffset(rowRef.current);
  }, [cancelSettle]);

  useEffect(reset, [resetKey, reset]);
  useEffect(() => () => cancelSettle(), [cancelSettle]);

  const isBlockedTarget = (target: HTMLElement) => {
    if (target.closest("button, input, select, textarea, a, label")) return true;
    const editable = target.closest('[contenteditable="true"]') as HTMLElement | null;
    return Boolean(editable && document.activeElement === editable);
  };

  const handlePointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (e.pointerType !== "touch") return;

      cancelSettle();
      rowRef.current?.classList.remove("is-dragging");
      const startOffset = offsetRef.current;
      gestureRef.current = {
        pointerId: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        startOffset,
        latestOffset: startOffset,
        swiping: false,
        blocked: isBlockedTarget(e.target as HTMLElement),
        captured: false,
        samples: [{ x: e.clientX, t: e.timeStamp }],
      };
      // Em repouso o deslocamento já é 0 no CSS: não mexer no estilo no
      // pointerdown evita cancelar o toque nativo que abre o teclado.
      if (startOffset !== 0) applyOffset(startOffset);
    },
    [applyOffset, cancelSettle],
  );

  const handlePointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const gesture = gestureRef.current;
      if (!gesture || gesture.pointerId !== e.pointerId || gesture.blocked) return;

      const deltaX = e.clientX - gesture.x;
      const deltaY = e.clientY - gesture.y;
      const absX = Math.abs(deltaX);
      const absY = Math.abs(deltaY);

      if (
        !gesture.swiping &&
        absX > HORIZONTAL_START_PX &&
        absX > absY * HORIZONTAL_START_RATIO
      ) {
        gesture.swiping = true;
        rowRef.current?.classList.add("is-dragging", "is-sliding");
        if (!gesture.captured) {
          e.currentTarget.setPointerCapture?.(e.pointerId);
          gesture.captured = true;
        }
      }

      if (!gesture.swiping || absX <= absY) return;

      gesture.samples = pushSwipeSample(gesture.samples, {
        x: e.clientX,
        t: e.timeStamp,
      });
      gesture.latestOffset = applySwipeResistance(gesture.startOffset + deltaX);
      applyOffset(gesture.latestOffset);
    },
    [applyOffset],
  );

  const endGesture = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const gesture = gestureRef.current;
      if (!gesture || gesture.pointerId !== e.pointerId) return;
      gestureRef.current = null;

      if (gesture.captured) {
        e.currentTarget.releasePointerCapture?.(e.pointerId);
      }
      if (gesture.blocked) return;
      if (!gesture.swiping) return;

      rowRef.current?.classList.remove("is-dragging");

      // Um swipe não deve virar tap no item embaixo do dedo.
      suppressClickUntilRef.current = Date.now() + 350;

      const velocity = getSwipeReleaseVelocity(gesture.samples);
      settleTo(getSwipeSettleTarget(gesture.latestOffset, velocity), velocity);
    },
    [settleTo],
  );

  const handlePointerCancel = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const gesture = gestureRef.current;
      if (!gesture || gesture.pointerId !== e.pointerId) return;
      gestureRef.current = null;
      rowRef.current?.classList.remove("is-dragging");

      if (gesture.captured) {
        e.currentTarget.releasePointerCapture?.(e.pointerId);
      }
      settleTo(swiped ? -SWIPE_REVEAL_PX : 0, 0);
    },
    [settleTo, swiped],
  );

  const handleClickCapture = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (suppressClickUntilRef.current > Date.now()) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      const target = e.target as HTMLElement;
      if (target.closest(".swipe-to-delete-btn")) return;
      if (swiped) settleTo(0, 0);
    },
    [settleTo, swiped],
  );

  return (
    <div
      className={`swipe-to-delete-row${swiped ? " swiped" : ""}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endGesture}
      onPointerCancel={handlePointerCancel}
      onClickCapture={handleClickCapture}
    >
      <div className="swipe-row-inner">
        {children}
      </div>
      <button
        className="swipe-to-delete-btn"
        type="button"
        aria-label="Excluir"
        onClick={() => {
          onDelete();
          settleTo(0, 0);
        }}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="3 6 5 6 21 6" />
          <path d="M8 6V4h8v2" />
          <path d="M19 6l-1 14H6L5 6" />
        </svg>
      </button>
    </div>
  );
}
