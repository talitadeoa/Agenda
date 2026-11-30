export interface VerticalBar {
  label: string;
  value: number;
  title?: string;
}

export interface HorizontalBar {
  label: string;
  value: number;
  valueLabel: string;
  caption?: string;
  title?: string;
}

interface BarChartProps {
  bars: VerticalBar[];
  height?: number;
  formatValue?: (value: number) => string;
}

export function BarChart({ bars, height = 120, formatValue }: BarChartProps) {
  const max = Math.max(1, ...bars.map((bar) => bar.value));

  return (
    <div className="stats-barchart" role="img">
      {bars.map((bar, index) => {
        const percent = (bar.value / max) * 100;
        const valueText = formatValue ? formatValue(bar.value) : String(bar.value);
        return (
          <div
            className="stats-barchart-col"
            key={`${bar.label}-${index}`}
            title={bar.title ?? `${bar.label}: ${bar.value}`}
          >
            <span className="stats-barchart-value">{bar.value > 0 ? valueText : ""}</span>
            <div className="stats-barchart-track" style={{ height }}>
              <div className="stats-barchart-fill" style={{ height: `${percent}%` }} />
            </div>
            <span className="stats-barchart-label">{bar.label}</span>
          </div>
        );
      })}
    </div>
  );
}

interface HBarChartProps {
  items: HorizontalBar[];
}

export function HBarChart({ items }: HBarChartProps) {
  const max = Math.max(1, ...items.map((item) => item.value));

  return (
    <div className="stats-hbarchart">
      {items.map((item, index) => (
        <div className="stats-hbar-row" key={`${item.label}-${index}`}>
          <div className="stats-hbar-head">
            <span className="stats-hbar-label" title={item.title ?? item.label}>
              {item.label}
            </span>
            <span className="stats-hbar-value">{item.valueLabel}</span>
          </div>
          <div className="stats-hbar-track">
            <div className="stats-hbar-fill" style={{ width: `${(item.value / max) * 100}%` }} />
          </div>
          {item.caption && <span className="stats-hbar-caption">{item.caption}</span>}
        </div>
      ))}
    </div>
  );
}

interface SparkBarsProps {
  counts: number[];
  labels: string[];
}

export function SparkBars({ counts, labels }: SparkBarsProps) {
  const max = Math.max(1, ...counts);

  return (
    <div className="stats-spark" aria-hidden>
      {counts.map((count, index) => (
        <div
          className="stats-spark-col"
          key={`${labels[index] ?? index}-${index}`}
          title={`${labels[index] ?? ""}: ${count}`}
        >
          <div className="stats-spark-fill" style={{ height: `${(count / max) * 100}%` }} />
        </div>
      ))}
    </div>
  );
}
