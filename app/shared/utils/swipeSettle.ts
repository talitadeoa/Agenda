import { isSwipeSpringSettled, stepSwipeSpring } from "./swipeOffset";

export interface SwipeSettleHandle {
  cancel: () => void;
}

interface RunSwipeSettleOptions {
  from: number;
  /** Velocidade do dedo na soltura, em px/ms. */
  velocity: number;
  to: number;
  onFrame: (position: number) => void;
  onDone: () => void;
  reducedMotion?: boolean;
}

/**
 * Fase de soltura de um gesto: mola semeada com a velocidade da soltura.
 * Pode ser interrompida a qualquer momento (basta cancelar e assumir a posição atual).
 */
export function runSwipeSettle({
  from,
  velocity,
  to,
  onFrame,
  onDone,
  reducedMotion = false,
}: RunSwipeSettleOptions): SwipeSettleHandle {
  if (
    reducedMotion ||
    typeof window === "undefined" ||
    typeof window.requestAnimationFrame !== "function"
  ) {
    onFrame(to);
    onDone();
    return { cancel: () => {} };
  }

  let state = { position: from, velocity: velocity * 1000 };
  let lastFrame = window.performance?.now?.() ?? Date.now();
  let frame = 0;
  let cancelled = false;

  const tick = (timestamp: number) => {
    if (cancelled) return;

    const dt = (timestamp - lastFrame) / 1000;
    lastFrame = timestamp;
    state = stepSwipeSpring(state, to, dt);
    onFrame(state.position);

    if (isSwipeSpringSettled(state, to)) {
      onFrame(to);
      onDone();
      return;
    }

    frame = window.requestAnimationFrame(tick);
  };

  frame = window.requestAnimationFrame(tick);

  return {
    cancel: () => {
      cancelled = true;
      if (frame) window.cancelAnimationFrame(frame);
    },
  };
}

export function prefersReducedMotion() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
