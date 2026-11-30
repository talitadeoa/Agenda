import { useEffect, useId, useRef, useState } from "react";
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

  const basePoints = series[0]?.points ?? [];
  if (basePoints.length === 0) return null;

  const max = Math.max(
    1,
    ...series.flatMap((item) => item.points.map((point) => point.value)),
  );
  const count = basePoints.length;
  const naturalWidth = Math.max(count - 1, 1) * STEP + PAD_X * 2;
  const width = Math.max(naturalWidth, measuredWidth ?? naturalWidth);
  const innerWidth = width - PAD_X * 2;
  const innerHeight = height - PAD_TOP - PAD_BOTTOM;

  const xAt = (index: number) =>
    count === 1 ? width / 2 : PAD_X + (index / (count - 1)) * innerWidth;
  const yAt = (value: number) => PAD_TOP + innerHeight - (value / max) * innerHeight;

  const baseline = PAD_TOP + innerHeight;
  const withValues = series.length === 1;
  const areaTopOpacity = series.length === 1 ? 0.28 : 0.18;
  const ariaLabel = series.map((item) => item.label).join(" e ");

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
    <div className="stats-linechart" ref={ref} role="img" aria-label={ariaLabel}>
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
                <circle
                  className="stats-linechart-dot"
                  cx={x}
                  cy={y}
                  r={3.5}
                  style={{ fill: item.color }}
                />
              </g>
            );
          }),
        )}
        {basePoints.map((point, index) => (
          <text
            className="stats-linechart-label"
            key={`label-${point.label}-${index}`}
            x={xAt(index)}
            y={height - 8}
          >
            {point.label}
          </text>
        ))}
      </svg>
    </div>
  );
}
