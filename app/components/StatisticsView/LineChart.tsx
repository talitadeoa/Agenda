import {
  useEffect,
  useId,
  useRef,
  useState,
  type MouseEvent,
} from "react";
import type { VerticalBar } from "./BarChart";

export interface LineSeries {
  key: string;
  label: string;
  color: string;
  points: VerticalBar[];
}

interface LineChartProps {
  series: LineSeries[];
  height?: number;
  formatValue?: (value: number) => string;
  /** Desliga as áreas preenchidas: melhor para muitas séries comparáveis. */
  showAreas?: boolean;
  /** Força a legenda mesmo com uma série só (útil para identificar a rotina). */
  showLegend?: boolean;
}

interface Point {
  x: number;
  y: number;
}

const PAD_X = 22;
const PAD_TOP = 20;
const PAD_BOTTOM = 26;
const STEP = 40;
const CURVE_TENSION = 0.18;
/** Acima disso os pontos ficam apertados demais para caber na largura da tela. */
const FIT_MAX_POINTS = 32;
const LABEL_MIN_SPACING = 30;
const VALUE_MIN_SPACING = 20;

function useElementWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState<number | null>(null);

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

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Ids de gradiente precisam ser seguros: as chaves das séries podem trazer
 * espaços e dois-pontos (ex.: `rotina::subtarefa`). */
function gradientId(base: string, key: string): string {
  return `${base}-${key.replace(/[^a-zA-Z0-9_-]/g, "_")}`;
}

function buildSmoothPath(
  points: Point[],
  top: number,
  bottom: number,
): string {
  if (points.length === 0) return "";
  if (points.length === 1) {
    return `M ${points[0].x} ${points[0].y}`;
  }

  let path = `M ${points[0].x} ${points[0].y}`;

  for (let index = 0; index < points.length - 1; index += 1) {
    const previous = points[index - 1] ?? points[index];
    const current = points[index];
    const next = points[index + 1];
    const afterNext = points[index + 2] ?? next;

    const cp1x = current.x + (next.x - previous.x) * CURVE_TENSION;
    const cp1y = clamp(
      current.y + (next.y - previous.y) * CURVE_TENSION,
      top,
      bottom,
    );
    const cp2x = next.x - (afterNext.x - current.x) * CURVE_TENSION;
    const cp2y = clamp(
      next.y - (afterNext.y - current.y) * CURVE_TENSION,
      top,
      bottom,
    );

    path += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${next.x} ${next.y}`;
  }

  return path;
}

function buildAreaPath(points: Point[], linePath: string, baseline: number): string {
  if (points.length === 0) return "";
  if (points.length === 1) {
    const only = points[0];
    return `M ${only.x} ${baseline} L ${only.x} ${only.y} L ${only.x} ${baseline} Z`;
  }
  const first = points[0];
  const last = points[points.length - 1];
  return `${linePath} L ${last.x} ${baseline} L ${first.x} ${baseline} Z`;
}

export function LineChart({
  series,
  height = 140,
  formatValue,
  showAreas = true,
  showLegend = series.length > 1,
}: LineChartProps) {
  const [ref, measuredWidth] = useElementWidth<HTMLDivElement>();
  const uid = useId().replace(/:/g, "");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const basePoints = series[0]?.points ?? [];
  const seriesSignature = series.map((item) => item.key).join("|");
  const pointCount = basePoints.length;

  useEffect(() => {
    setActiveIndex(null);
  }, [seriesSignature, pointCount]);

  if (basePoints.length === 0) return null;

  const max = Math.max(
    1,
    ...series.flatMap((item) => item.points.map((point) => point.value)),
  );
  const count = basePoints.length;
  const naturalWidth = Math.max(count - 1, 1) * STEP + PAD_X * 2;
  const canFit =
    measuredWidth !== null && measuredWidth >= 220 && count <= FIT_MAX_POINTS;
  const width = canFit
    ? measuredWidth
    : Math.max(naturalWidth, measuredWidth ?? naturalWidth);
  const innerWidth = width - PAD_X * 2;
  const innerHeight = height - PAD_TOP - PAD_BOTTOM;

  const xAt = (index: number) =>
    count === 1 ? width / 2 : PAD_X + (index / (count - 1)) * innerWidth;
  const yAt = (value: number) => PAD_TOP + innerHeight - (value / max) * innerHeight;
  const spacing = count > 1 ? innerWidth / (count - 1) : innerWidth;

  const labelEvery = Math.max(
    1,
    Math.ceil(LABEL_MIN_SPACING / Math.max(spacing, 1)),
  );
  const visibleLabels = new Set<number>();
  if (labelEvery === 1) {
    for (let index = 0; index < count; index += 1) visibleLabels.add(index);
  } else {
    visibleLabels.add(0);
    for (let index = labelEvery; index < count - 1; index += labelEvery) {
      if (count - 1 - index >= labelEvery) visibleLabels.add(index);
    }
    visibleLabels.add(count - 1);
  }

  const baseline = PAD_TOP + innerHeight;
  const withValues = series.length === 1 && spacing >= VALUE_MIN_SPACING;
  const dotRadius = spacing < 16 ? 2.2 : 3.5;
  const areaTopOpacity = series.length === 1 ? 0.28 : 0.18;
  const ariaLabel = series.map((item) => item.label).join(" e ");

  const handleChartClick = (event: MouseEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0) return;
    const relativeX = ((event.clientX - rect.left) / rect.width) * width;
    const index =
      count === 1
        ? 0
        : Math.round(((relativeX - PAD_X) / innerWidth) * (count - 1));
    setActiveIndex(clamp(index, 0, count - 1));
  };

  const activePosition = activeIndex ?? 0;
  const activePoint =
    activeIndex !== null ? basePoints[activeIndex] ?? null : null;

  const rendered = series.map((item) => {
    const coords = item.points
      .slice(0, count)
      .map((point, index) => ({ x: xAt(index), y: yAt(point.value) }));
    const linePath = buildSmoothPath(coords, PAD_TOP, baseline);
    return {
      ...item,
      coords,
      linePath,
      areaPath: buildAreaPath(coords, linePath, baseline),
    };
  });

  return (
    <div className="stats-linechart" ref={ref}>
      {showLegend && (
        <div className="stats-linechart-legend">
          {series.map((item) => (
            <span className="stats-linechart-legend-item" key={item.key}>
              <span
                className="stats-linechart-legend-swatch"
                style={{ background: item.color }}
                aria-hidden
              />
              {item.label}
            </span>
          ))}
        </div>
      )}
      <svg
        className="stats-linechart-svg"
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={ariaLabel}
        onClick={handleChartClick}
      >
        <defs>
          {showAreas &&
            rendered.map((item) => (
              <linearGradient
                key={item.key}
                id={gradientId(uid, item.key)}
                x1="0"
                x2="0"
                y1={PAD_TOP}
                y2={baseline}
                gradientUnits="userSpaceOnUse"
              >
                <stop
                  offset="0%"
                  style={{ stopColor: item.color, stopOpacity: areaTopOpacity }}
                />
                <stop offset="100%" style={{ stopColor: item.color, stopOpacity: 0 }} />
              </linearGradient>
            ))}
        </defs>
        <line className="stats-linechart-grid" x1={PAD_X} y1={baseline} x2={width - PAD_X} y2={baseline} />
        <line className="stats-linechart-grid" x1={PAD_X} y1={PAD_TOP} x2={width - PAD_X} y2={PAD_TOP} />
        {showAreas &&
          rendered.map((item) => (
            <path
              key={`area-${item.key}`}
              className="stats-linechart-area"
              d={item.areaPath}
              fill={`url(#${gradientId(uid, item.key)})`}
            />
          ))}
        {rendered.map((item) => (
          <path
            key={`line-${item.key}`}
            className="stats-linechart-line"
            d={item.linePath}
            style={{ stroke: item.color }}
          />
        ))}
        {rendered.map((item) =>
          item.points.slice(0, count).map((point, index) => {
            const { x, y } = item.coords[index];
            return (
              <g key={`${item.key}-${point.label}-${index}`}>
                <title>
                  {point.title ??
                    `${item.label} · ${point.label}: ${point.value}`}
                </title>
                {withValues && point.value > 0 && (
                  <text className="stats-linechart-value" x={x} y={y - 8}>
                    {formatValue ? formatValue(point.value) : String(point.value)}
                  </text>
                )}
                {activeIndex === index && (
                  <circle
                    className="stats-linechart-dot-ring"
                    cx={x}
                    cy={y}
                    r={dotRadius + 3.5}
                    style={{ stroke: item.color }}
                  />
                )}
                <circle
                  className="stats-linechart-dot"
                  cx={x}
                  cy={y}
                  r={dotRadius}
                  style={{ fill: item.color }}
                />
              </g>
            );
          }),
        )}
        {basePoints.map((point, index) =>
          visibleLabels.has(index) ? (
            <text
              className="stats-linechart-label"
              key={`label-${point.label}-${index}`}
              x={xAt(index)}
              y={height - 8}
            >
              {point.label}
            </text>
          ) : null,
        )}
      </svg>
      {activePoint && (
        <div className="stats-linechart-readout" aria-live="polite">
          <span className="stats-linechart-readout-label">
            {activePoint.label}
          </span>
          <span className="stats-linechart-readout-values">
            {series.map((item) => {
              const value = item.points[activePosition]?.value ?? 0;
              return (
                <span className="stats-linechart-readout-item" key={item.key}>
                  <span
                    className="stats-linechart-legend-swatch"
                    style={{ background: item.color }}
                    aria-hidden
                  />
                  {item.label}:{" "}
                  <strong>
                    {formatValue ? formatValue(value) : String(value)}
                  </strong>
                </span>
              );
            })}
          </span>
        </div>
      )}
    </div>
  );
}
