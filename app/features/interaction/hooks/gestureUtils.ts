export function shouldStartHorizontalSwipe(
  absX: number,
  absY: number,
  minDistance = 12,
  ratio = 1.2,
) {
  return absX > minDistance && absX > absY * ratio;
}

export function shouldPreventHorizontalScroll(
  swiping: boolean,
  absX: number,
  absY: number,
) {
  return swiping && absX > absY;
}

interface EdgeSwipeOpenInput {
  startX: number;
  dx: number;
  dy: number;
  viewportWidth: number;
  from: "left" | "right";
  edgeGuard?: number;
  sideZoneCap?: number;
  sideZoneFactor?: number;
  minDistance?: number;
  horizontalRatio?: number;
}

export function shouldOpenFromEdgeSwipe({
  startX,
  dx,
  dy,
  viewportWidth,
  from,
  edgeGuard = 22,
  sideZoneCap = 220,
  sideZoneFactor = 0.32,
  minDistance = 64,
  horizontalRatio = 2.2,
}: EdgeSwipeOpenInput) {
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  const sideZone = Math.min(sideZoneCap, viewportWidth * sideZoneFactor);
  const isHorizontal = absX >= minDistance && absX > absY * horizontalRatio;

  if (!isHorizontal) return false;

  if (from === "left") {
    const fromLeftZone = startX >= edgeGuard && startX <= sideZone;
    return dx > 0 && fromLeftZone;
  }

  const fromRightZone =
    startX <= viewportWidth - edgeGuard && startX >= viewportWidth - sideZone;
  return dx < 0 && fromRightZone;
}

interface OverlayBackSwipeInput {
  startX: number;
  dx: number;
  dy: number;
  edgeGuard?: number;
  minDistance?: number;
  horizontalRatio?: number;
}

export function shouldTriggerOverlayBackSwipe({
  startX,
  dx,
  dy,
  edgeGuard = 22,
  minDistance = 64,
  horizontalRatio = 2.0,
}: OverlayBackSwipeInput) {
  const awayFromBrowserEdge = startX >= edgeGuard;
  return awayFromBrowserEdge && dx >= minDistance && Math.abs(dx) > Math.abs(dy) * horizontalRatio;
}

interface PageSwipeDeleteInput {
  swiping: boolean;
  dx: number;
  dy: number;
  horizontalRatio?: number;
  minDistance?: number;
}

export function resolvePageSwipeDeleteAction({
  swiping,
  dx,
  dy,
  horizontalRatio = 1.12,
  minDistance = 34,
}: PageSwipeDeleteInput): "open" | "close" | null {
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  if (!swiping || absX <= absY * horizontalRatio) return null;
  if (dx <= -minDistance) return "open";
  if (dx >= minDistance) return "close";
  return null;
}

interface BacklogDragRatioInput {
  startRatio: number;
  startY: number;
  currentY: number;
  viewportHeight: number;
  minRatio: number;
  maxRatio: number;
}

export function getBacklogRatioFromDrag({
  startRatio,
  startY,
  currentY,
  viewportHeight,
  minRatio,
  maxRatio,
}: BacklogDragRatioInput) {
  const safeViewport = viewportHeight || 1;
  const delta = currentY - startY;
  return Math.min(
    Math.max(startRatio - delta / safeViewport, minRatio),
    maxRatio,
  );
}

interface BacklogCloseInput {
  dragDownDistance: number;
  latestRatio: number;
  minRatio: number;
  closeDragDistance?: number;
  compactEpsilon?: number;
}

export function shouldCloseBacklogFromDrag({
  dragDownDistance,
  latestRatio,
  minRatio,
  closeDragDistance = 52,
  compactEpsilon = 0.005,
}: BacklogCloseInput) {
  const reachedCompactThreshold = latestRatio <= minRatio + compactEpsilon;
  return dragDownDistance > closeDragDistance && reachedCompactThreshold;
}

export function getBacklogSnapPoint(
  latestRatio: number,
  minRatio: number,
  maxRatio: number,
) {
  const snapPoints = [
    minRatio,
    minRatio + 0.10,
    minRatio + 0.20,
    (minRatio + maxRatio) / 2,
    maxRatio - 0.10,
    maxRatio,
  ];
  return snapPoints.reduce((previous, current) =>
    Math.abs(current - latestRatio) < Math.abs(previous - latestRatio)
      ? current
      : previous,
  );
}

interface BacklogFlickCloseInput {
  dragDownDistance: number;
  latestRatio: number;
  minRatio: number;
  /** px/ms — positivo para baixo. */
  velocity?: number;
  closeDragDistance?: number;
  flickVelocity?: number;
  compactEpsilon?: number;
}

/**
 * Fechar o painel: por distância (já no compacto e arrastando além do limite)
 * OU por flick para baixo, mesmo que o arrasto tenha sido curto.
 */
export function shouldCloseBacklogFromFlick({
  dragDownDistance,
  latestRatio,
  minRatio,
  velocity = 0,
  closeDragDistance = 52,
  flickVelocity = 0.5,
  compactEpsilon = 0.005,
}: BacklogFlickCloseInput) {
  if (dragDownDistance <= 0) return false;
  if (velocity >= flickVelocity) return true;
  return shouldCloseBacklogFromDrag({
    dragDownDistance,
    latestRatio,
    minRatio,
    closeDragDistance,
    compactEpsilon,
  });
}

interface CalendarSwipeInput {
  dx: number;
  dy: number;
  minDistance?: number;
  horizontalRatio?: number;
}

/**
 * Intenção de um gesto no espaço vago da grade de time blocking:
 * - `tap`: toque curto — abre o diálogo de criação no horário do dedo;
 * - `horizontal-swipe`: deslize horizontal — navega entre os dias (mobile);
 * - `drag`: movimento vertical (seleção de horário) ou ainda abaixo do
 *   limiar de deslize, continua o fluxo de arraste atual.
 */
export type TimeBlockGesture = "tap" | "horizontal-swipe" | "drag";

interface TimeBlockGestureInput {
  dx: number;
  dy: number;
  /** Deslocamento horizontal mínimo (px) para caracterizar um deslize. */
  minSwipeDistance?: number;
  /** Movimento máximo (px) em cada eixo para ainda ser considerado toque. */
  tapSlop?: number;
  /** |dx| precisa superar |dy| * ratio para o gesto ser horizontal. */
  horizontalRatio?: number;
}

/**
 * Decide o que o dedo quis fazer no espaço vago da grade. Sem esta decisão
 * explícita, um deslize horizontal caía no fluxo de criação de bloco e abria o
 * diálogo no horário errado.
 */
export function resolveTimeBlockGesture({
  dx,
  dy,
  minSwipeDistance = 44,
  tapSlop = 8,
  horizontalRatio = 1.2,
}: TimeBlockGestureInput): TimeBlockGesture {
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);

  if (absX <= tapSlop && absY <= tapSlop) return "tap";
  if (absX > absY * horizontalRatio && absX >= minSwipeDistance) {
    return "horizontal-swipe";
  }
  return "drag";
}

export function resolveCalendarSwipeAction({
  dx,
  dy,
  minDistance = 50,
  horizontalRatio = 1.2,
}: CalendarSwipeInput): "previous" | "next" | null {
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  if (absX < minDistance || absX <= absY * horizontalRatio) return null;
  return dx > 0 ? "previous" : "next";
}
