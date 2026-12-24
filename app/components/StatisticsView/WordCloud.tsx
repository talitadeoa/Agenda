import { useEffect, useMemo, useRef, useState } from "react";
import type { WordCount } from "@features/stats";
import { countLabel } from "./format";
import { layoutWordCloud, type WordCloudPlacement } from "./wordCloudLayout";

const MIN_HEIGHT = 180;
const MAX_HEIGHT = 320;
const ACCENT_COLORS = [
  "var(--color-theme-accent-primary)",
  "var(--color-theme-accent-secondary)",
  "var(--color-theme-accent-tertiary)",
  "var(--color-theme-accent-quaternary)",
];

interface WordCloudProps {
  words: WordCount[];
  height?: number;
  emptyLabel?: string;
}

function useContainerWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const update = () => setWidth(element.clientWidth);
    update();

    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return [ref, width] as const;
}

function resolveFontFamily(element: HTMLElement | null): string {
  const style = element ? getComputedStyle(element).fontFamily : "";
  return style || "Inter, system-ui, sans-serif";
}

function createMeasurer(fontFamily: string) {
  if (typeof document === "undefined") return undefined;
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) return undefined;

  return (text: string, fontSize: number): number => {
    context.font = `600 ${fontSize}px ${fontFamily}`;
    if (typeof context.measureText !== "function") return text.length * fontSize * 0.56;
    return context.measureText(text).width;
  };
}

function colorForIndex(index: number): string {
  return ACCENT_COLORS[index % ACCENT_COLORS.length];
}

export function WordCloud({ words, height = 240, emptyLabel = "Sem palavras." }: WordCloudProps) {
  const [containerRef, width] = useContainerWidth<HTMLDivElement>();
  const [measurer, setMeasurer] = useState<
    ((text: string, fontSize: number) => number) | undefined
  >(undefined);

  useEffect(() => {
    const fontFamily = resolveFontFamily(containerRef.current);
    setMeasurer(() => createMeasurer(fontFamily));
  }, [containerRef]);

  const canvasHeight = Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, height));

  const placements = useMemo<WordCloudPlacement[]>(() => {
    if (words.length === 0 || width <= 0) return [];
    return layoutWordCloud(words, {
      width,
      height: canvasHeight,
      measure: measurer,
    });
  }, [words, width, canvasHeight, measurer]);

  const total = useMemo(
    () => words.reduce((sum, item) => sum + item.count, 0),
    [words],
  );

  const summary = useMemo(() => {
    if (placements.length === 0) {
      return width === 0 ? "Nuvem de palavras" : emptyLabel;
    }
    const top = [...placements].sort(
      (a, b) => b.count - a.count || a.word.localeCompare(b.word),
    );
    const topThree = top.slice(0, 3).map((item) => `${item.word} (${item.count})`);
    return `${countLabel(placements.length, "palavra", "palavras")}, ${countLabel(total, "ocorrência", "ocorrências")}. Destaques: ${topThree.join(", ")}.`;
  }, [placements, total, emptyLabel, width]);

  return (
    <div
      ref={containerRef}
      className="stats-wordcloud"
      style={{ height: canvasHeight }}
      role="img"
      aria-label={summary}
    >
      {width === 0 ? null : placements.length === 0 ? (
        <p className="stats-wordcloud-empty">{emptyLabel}</p>
      ) : (
        placements.map((placement, index) => (
          <span
            key={placement.word}
            className="stats-wordcloud-word"
            title={`${placement.word}: ${placement.count}`}
            style={{
              left: placement.x,
              top: placement.y,
              fontSize: placement.fontSize,
              color: colorForIndex(index),
            }}
          >
            {placement.word}
          </span>
        ))
      )}
    </div>
  );
}
