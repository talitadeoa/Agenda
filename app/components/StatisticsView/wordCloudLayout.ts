export interface WordCloudWord {
  word: string;
  count: number;
}

export interface WordCloudPlacement {
  word: string;
  count: number;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
}

export interface WordCloudLayoutOptions {
  width: number;
  height: number;
  minFontSize?: number;
  maxFontSize?: number;
  /** Espaçamento mínimo entre as palavras. */
  gap?: number;
  /** Medidor de texto; o componente injeta o canvas, os testes usam estimativa. */
  measure?: (text: string, fontSize: number) => number;
}

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface SizedWord extends WordCloudWord {
  fontSize: number;
  width: number;
  height: number;
}

const DEFAULT_MIN_FONT_SIZE = 13;
const DEFAULT_MAX_FONT_SIZE = 34;
const DEFAULT_GAP = 6;
const LINE_HEIGHT_RATIO = 1.18;
const FONT_SCALES = [1, 0.85, 0.7];
const RING_STEP = 5;
const ARC_SPACING = 10;

function estimateWidth(text: string, fontSize: number): number {
  return text.length * fontSize * 0.56;
}

function sizeWords(
  words: WordCloudWord[],
  minFontSize: number,
  maxFontSize: number,
  measure: (text: string, fontSize: number) => number,
): SizedWord[] {
  const counts = words.map((item) => item.count);
  const maxCount = Math.max(1, ...counts);
  const minCount = Math.min(...counts, maxCount);

  return words.map((item) => {
    const span = Math.max(1, maxCount - minCount);
    const ratio = item.count >= maxCount ? 1 : Math.sqrt(Math.max(0, item.count - minCount) / span);
    const fontSize = Math.round(minFontSize + ratio * (maxFontSize - minFontSize));
    return {
      ...item,
      fontSize,
      width: measure(item.word, fontSize),
      height: fontSize * LINE_HEIGHT_RATIO,
    };
  });
}

function overlaps(a: Rect, b: Rect, gap: number): boolean {
  return (
    a.x < b.x + b.width + gap &&
    a.x + a.width + gap > b.x &&
    a.y < b.y + b.height + gap &&
    a.y + a.height + gap > b.y
  );
}

function findSpot(
  width: number,
  height: number,
  wordWidth: number,
  wordHeight: number,
  placed: Rect[],
  gap: number,
): { x: number; y: number } | null {
  const centerX = width / 2;
  const centerY = height / 2;
  const maxRadius = Math.hypot(width, height) / 2 + Math.max(wordWidth, wordHeight);

  for (let radius = 0; radius <= maxRadius; radius += RING_STEP) {
    const steps = radius === 0 ? 1 : Math.max(6, Math.ceil((2 * Math.PI * radius) / ARC_SPACING));
    const phase = (radius / RING_STEP) * 0.7;

    for (let step = 0; step < steps; step += 1) {
      const angle = phase + (step * 2 * Math.PI) / steps;
      const x = centerX + Math.cos(angle) * radius - wordWidth / 2;
      const y = centerY + Math.sin(angle) * radius - wordHeight / 2;

      if (x < gap || y < gap) continue;
      if (x + wordWidth > width - gap || y + wordHeight > height - gap) continue;

      const candidate: Rect = { x, y, width: wordWidth, height: wordHeight };
      if (!placed.some((rect) => overlaps(candidate, rect, gap))) {
        return { x, y };
      }
    }
  }

  return null;
}

function attemptLayout(
  words: WordCloudWord[],
  width: number,
  height: number,
  scale: number,
  minFontSize: number,
  maxFontSize: number,
  gap: number,
  measure: (text: string, fontSize: number) => number,
): WordCloudPlacement[] {
  const sized = sizeWords(
    words,
    Math.max(8, Math.round(minFontSize * scale)),
    Math.max(9, Math.round(maxFontSize * scale)),
    measure,
  );

  const placements: WordCloudPlacement[] = [];
  const placed: Rect[] = [];

  for (const item of sized) {
    const spot = findSpot(width, height, item.width, item.height, placed, gap);
    if (!spot) continue;

    const rect: Rect = { x: spot.x, y: spot.y, width: item.width, height: item.height };
    placed.push(rect);
    placements.push({
      word: item.word,
      count: item.count,
      x: Math.round(spot.x),
      y: Math.round(spot.y),
      width: Math.round(item.width),
      height: Math.round(item.height),
      fontSize: item.fontSize,
    });
  }

  return placements;
}

/**
 * Posiciona as palavras em espiral a partir do centro, sem sobreposição.
 * Determinístico: a mesma entrada produz sempre o mesmo layout.
 */
export function layoutWordCloud(
  words: WordCloudWord[],
  options: WordCloudLayoutOptions,
): WordCloudPlacement[] {
  const { width, height } = options;
  if (words.length === 0 || width <= 0 || height <= 0) return [];

  const minFontSize = options.minFontSize ?? DEFAULT_MIN_FONT_SIZE;
  const maxFontSize = options.maxFontSize ?? DEFAULT_MAX_FONT_SIZE;
  const gap = options.gap ?? DEFAULT_GAP;
  const measure = options.measure ?? estimateWidth;

  let best: WordCloudPlacement[] = [];
  for (const scale of FONT_SCALES) {
    const placements = attemptLayout(
      words,
      width,
      height,
      scale,
      minFontSize,
      maxFontSize,
      gap,
      measure,
    );
    if (placements.length > best.length) best = placements;
    if (placements.length === words.length) return placements;
  }

  return best;
}
