export const SWIPE_REVEAL_PX = 84;
export const SWIPE_OPEN_THRESHOLD_PX = 42;
/** px/ms — um flick mais rápido que isso abre/fecha mesmo com pouco deslocamento. */
export const SWIPE_FLICK_VELOCITY = 0.5;
/** Deslocamento máximo para um toque continuar sendo tap e não arrasto. */
const TAP_TOLERANCE_PX = 10;

const SWIPE_EDGE_RESISTANCE = 0.25;
/** Só os últimos 100ms do dedo entram no cálculo de velocidade. */
const SWIPE_SAMPLE_WINDOW_MS = 100;
const SWIPE_SAMPLE_LIMIT = 5;

export interface SwipeSample {
  x: number;
  t: number;
}

export function isTapWithinTolerance(
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  tolerance = TAP_TOLERANCE_PX,
) {
  return (
    Math.abs(endX - startX) <= tolerance && Math.abs(endY - startY) <= tolerance
  );
}

export interface SwipeSpringState {
  position: number;
  velocity: number;
}

export function getSwipeStartOffset(isOpen: boolean) {
  return isOpen ? -SWIPE_REVEAL_PX : 0;
}

/** Progresso 0..1 do gesto — um único valor do qual o visual deriva. */
function getSwipeProgress(offset: number) {
  if (offset >= 0) return 0;
  return Math.min(1, -offset / SWIPE_REVEAL_PX);
}

/**
 * Resistência nas bordas: puxar além do limite move uma fração da distância,
 * em vez de parar no seco (que parece "bater numa parede").
 */
export function applySwipeResistance(offset: number) {
  if (offset > 0) return offset * SWIPE_EDGE_RESISTANCE;
  if (offset < -SWIPE_REVEAL_PX) {
    return -SWIPE_REVEAL_PX + (offset + SWIPE_REVEAL_PX) * SWIPE_EDGE_RESISTANCE;
  }
  return offset;
}

/** Velocidade do gesto em px/ms, a partir das amostras recentes do dedo. */
export function getSwipeReleaseVelocity(samples: SwipeSample[]) {
  if (samples.length < 2) return 0;
  const first = samples[0];
  const last = samples[samples.length - 1];
  const elapsed = last.t - first.t;
  if (elapsed <= 0) return 0;
  return (last.x - first.x) / elapsed;
}

/**
 * Guarda só a cauda recente do movimento. Um dedo parado por 300ms antes de
 * soltar não pode diluir o flick e fazer o gesto parecer lento.
 */
export function pushSwipeSample(samples: SwipeSample[], sample: SwipeSample) {
  const cutoff = sample.t - SWIPE_SAMPLE_WINDOW_MS;
  const recent = samples.filter((entry) => entry.t >= cutoff);
  recent.push(sample);
  return recent.slice(-SWIPE_SAMPLE_LIMIT);
}

/** Alvo da mola na soltura: revelado ou fechado, decidido por distância ou flick. */
export function getSwipeSettleTarget(offset: number, velocity: number) {
  return shouldOpenSwipe(offset, velocity) ? -SWIPE_REVEAL_PX : 0;
}

/** Fecha por distância OU por flick: um flick rápido não pode ser ignorado. */
export function shouldOpenSwipe(
  offset: number,
  velocity: number,
  threshold = SWIPE_OPEN_THRESHOLD_PX,
) {
  if (velocity <= -SWIPE_FLICK_VELOCITY) return true;
  if (velocity >= SWIPE_FLICK_VELOCITY) return false;
  return offset <= -threshold;
}

/**
 * Solta o conteúdo para seguir o dedo 1:1 em px. O container ganha os valores
 * inline (`--swipe-x`/`--swipe-progress`) que vencem a classe `.swiped`
 * durante o arrasto; ao final são removidos e o CSS volta a mandar.
 */
export function setSwipeOffset(el: HTMLElement | null, offset: number) {
  if (!el) return;
  el.style.setProperty("--swipe-x", `${offset}px`);
  el.style.setProperty("--swipe-progress", String(getSwipeProgress(offset)));
}

export function clearSwipeOffset(el: HTMLElement | null) {
  if (!el) return;
  el.style.removeProperty("--swipe-x");
  el.style.removeProperty("--swipe-progress");
}

/**
 * Um passo de mola amortecida. Usada na soltura do dedo para que o elemento
 * saia na velocidade em que foi arremessado — e possa ser agarrado no meio.
 * `velocity` em px/s, `dt` em segundos.
 */
export function stepSwipeSpring(
  state: SwipeSpringState,
  target: number,
  dtSeconds: number,
  stiffness = 520,
  damping = 42,
): SwipeSpringState {
  const dt = Math.min(Math.max(dtSeconds, 0), 1 / 30);
  const acceleration =
    (target - state.position) * stiffness - state.velocity * damping;
  const velocity = state.velocity + acceleration * dt;
  const position = state.position + velocity * dt;
  return { position, velocity };
}

export function isSwipeSpringSettled(
  state: SwipeSpringState,
  target: number,
  positionEpsilon = 0.5,
  velocityEpsilon = 0.5,
) {
  return (
    Math.abs(state.position - target) <= positionEpsilon &&
    Math.abs(state.velocity) <= velocityEpsilon
  );
}
