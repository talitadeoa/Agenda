import type {
  ThemeName,
  ThemeOption,
  CheckboxStyle,
} from "@shared/types";
import {
  LIGHT_THEMES,
  DARK_THEMES,
  CHECKBOX_OPTIONS,
  themeSwatchGradient,
} from "@shared/constants";

interface ThemeSelectorProps {
  theme: ThemeName;
  lightTheme: ThemeName | null;
  darkTheme: ThemeName | null;
  onToggleTheme: (theme: ThemeName) => void;
  checkboxStyle: CheckboxStyle;
  onCheckboxStyleChange: (style: CheckboxStyle) => void;
  showMoonPhase: boolean;
  onShowMoonPhaseChange: (show: boolean) => void;
}

/**
 * Painel de temas, exibido embutido no menu do usuário (desktop e mobile).
 */
export function ThemeSelector({
  theme,
  lightTheme,
  darkTheme,
  onToggleTheme,
  checkboxStyle,
  onCheckboxStyleChange,
  showMoonPhase,
  onShowMoonPhaseChange,
}: ThemeSelectorProps) {
  const renderThemeOption = (option: ThemeOption) => {
    const isSelected = lightTheme === option.id || darkTheme === option.id;
    const isApplied = theme === option.id;

    return (
      <button
        key={option.id}
        type="button"
        className={`theme-circle-btn ${isApplied ? "active" : ""} ${isSelected ? "selected" : ""}`}
        onClick={() => onToggleTheme(option.id)}
        aria-pressed={isSelected}
        aria-current={isApplied ? "true" : undefined}
        title={
          isSelected
            ? `${option.label} — clique para remover`
            : option.label
        }
      >
        <span className="theme-circle" style={{ background: themeSwatchGradient(option.swatch) }} />
        {isSelected && (
          <span className="theme-selected-badge" aria-hidden="true">
            ✓
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="theme-picker">
      <div className="section-title">Tema claro</div>
      <div className="theme-scroll-area">
        <div className="theme-list horizontal">
          {LIGHT_THEMES.map(renderThemeOption)}
        </div>
      </div>

      <div className="section-title">Tema escuro</div>
      <div className="theme-scroll-area">
        <div className="theme-list horizontal">
          {DARK_THEMES.map(renderThemeOption)}
        </div>
      </div>

      <div className="divider" />

      <div className="section-title">Estilo do Checkbox</div>
      <div className="checkbox-style-grid">
        {CHECKBOX_OPTIONS.map((option) => (
          <button
            key={option.id}
            type="button"
            className={`checkbox-style-card ${checkboxStyle === option.id ? "active" : ""}`}
            onClick={() => onCheckboxStyleChange(option.id)}
          >
            <div className="checkbox-style-preview">
              <span
                className={`checkbox-input checkbox-${option.id} checkbox-preview-control`}
                aria-hidden="true"
              />
            </div>
          </button>
        ))}
      </div>

      <div className="divider" />

      <div className="layout-section">
        <div className="section-title">Astro</div>
        <label className="layout-option-row moon-phase-option">
          <span className="moon-phase-icon" aria-hidden>🌙</span>
          <input
            type="checkbox"
            className={`checkbox-input checkbox-${checkboxStyle}`}
            checked={showMoonPhase}
            onChange={(e) => onShowMoonPhaseChange(e.target.checked)}
            title="Mostrar fase da lua na data"
            aria-label="Mostrar fase da lua na data"
          />
        </label>
      </div>
    </div>
  );
}
