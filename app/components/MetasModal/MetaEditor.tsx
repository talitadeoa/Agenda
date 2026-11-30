import type { Meta } from "@shared/types";
import {
  META_MONTH_OPTIONS,
  META_PERIOD_OPTIONS,
  META_TEXTURES,
  metaTextureClass,
} from "@shared/constants";

interface MetaEditorProps {
  meta: Meta;
  onChange: (updates: Partial<Meta>) => void;
}

export function MetaEditor({ meta, onChange }: MetaEditorProps) {
  const selectedMonths = meta.months ?? [];
  const periodLabel =
    META_PERIOD_OPTIONS.find((option) => option.value === meta.period)?.label ??
    "Período";
  const textureLabel =
    META_TEXTURES.find((option) => option.id === meta.texture)?.label ?? "";

  const toggleMonth = (month: number) => {
    const next = selectedMonths.includes(month)
      ? selectedMonths.filter((value) => value !== month)
      : [...selectedMonths, month].sort((a, b) => a - b);
    onChange({ months: next.length > 0 ? next : undefined });
  };

  return (
    <div className="meta-editor">
      <div className="meta-editor-field">
        <div className="meta-editor-label-row">
          <span className="meta-editor-label">Período</span>
          <span className="meta-editor-value">{periodLabel}</span>
        </div>
        <div className="routine-segment" role="group" aria-label="Período da meta">
          {META_PERIOD_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              className={`routine-segment-btn ${
                meta.period === option.value ? "active" : ""
              }`}
              aria-pressed={meta.period === option.value}
              onClick={() => {
                if (option.value === "month") {
                  onChange({ period: option.value });
                  return;
                }
                onChange({ period: option.value, months: undefined });
              }}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {meta.period === "month" && (
        <div className="meta-editor-field">
          <span className="meta-editor-label">Meses da recorrência</span>
          <div className="meta-month-grid" role="group" aria-label="Meses da meta mensal">
            {META_MONTH_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                className={`routine-day-btn meta-month-btn ${
                  selectedMonths.includes(option.value) ? "active" : ""
                }`}
                aria-pressed={selectedMonths.includes(option.value)}
                onClick={() => toggleMonth(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
          <p className="meta-editor-hint">
            {selectedMonths.length === 0
              ? "Todos os meses"
              : `${selectedMonths.length} ${selectedMonths.length === 1 ? "mês selecionado" : "meses selecionados"}`}
          </p>
        </div>
      )}

      {meta.period === "custom" && (
        <div className="meta-editor-dates">
          <label className="meta-editor-date">
            <span className="meta-editor-label">Início</span>
            <input
              type="date"
              className="meta-editor-date-input"
              value={meta.startDate ?? ""}
              onChange={(event) =>
                onChange({ startDate: event.target.value || undefined })
              }
            />
          </label>
          <label className="meta-editor-date">
            <span className="meta-editor-label">Fim</span>
            <input
              type="date"
              className="meta-editor-date-input"
              value={meta.endDate ?? ""}
              onChange={(event) =>
                onChange({ endDate: event.target.value || undefined })
              }
            />
          </label>
        </div>
      )}

      <div className="meta-editor-field">
        <div className="meta-editor-label-row">
          <span className="meta-editor-label">Textura</span>
          <span className="meta-editor-value">{textureLabel}</span>
        </div>
        <div
          className="meta-texture-grid"
          role="radiogroup"
          aria-label="Textura de fundo"
        >
          {META_TEXTURES.map((option) => (
            <button
              key={option.id}
              type="button"
              className={`meta-texture-swatch ${metaTextureClass(option.id)} ${
                meta.texture === option.id ? "active" : ""
              }`}
              title={option.label}
              aria-label={option.label}
              aria-pressed={meta.texture === option.id}
              role="radio"
              aria-checked={meta.texture === option.id}
              onClick={() => onChange({ texture: option.id })}
            >
              {meta.texture === option.id && (
                <svg
                  className="meta-texture-check"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
