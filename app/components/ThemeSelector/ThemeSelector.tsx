import type {
  ThemeName,
  ThemeOption,
  CheckboxStyle,
  BarOrientation,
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
  barOrientation: BarOrientation;
  onBarOrientationChange: (orientation: BarOrientation) => void;
  autoHideBar: boolean;
  onAutoHideBarChange: (autoHide: boolean) => void;
  /** A barra auto-oculta só existe no desktop; o drawer mobile esconde a opção. */
  showAutoHideBarOption?: boolean;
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
  barOrientation,
  onBarOrientationChange,
  autoHideBar,
  onAutoHideBarChange,
  showAutoHideBarOption = true,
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

      <div className="layout-section">
        <div className="section-title">Layout</div>

        <div className="layout-option-row justify-end">
          <div className="layout-toggle-group">
            <button
              type="button"
              className={`layout-toggle-btn ${barOrientation === "vertical" ? "active" : ""}`}
              onClick={() => onBarOrientationChange("vertical")}
              title="Barra lateral vertical"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="4" height="18" rx="1" />
                <rect x="10" y="3" width="11" height="18" rx="1" strokeDasharray="2 2" opacity="0.5" />
              </svg>
            </button>
            <button
              type="button"
              className={`layout-toggle-btn ${barOrientation === "horizontal" ? "active" : ""}`}
              onClick={() => onBarOrientationChange("horizontal")}
              title="Barra horizontal no topo"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="18" height="4" rx="1" />
                <rect x="3" y="10" width="18" height="11" rx="1" strokeDasharray="2 2" opacity="0.5" />
              </svg>
            </button>
          </div>
        </div>

        {showAutoHideBarOption && (
          <div className="layout-option-row justify-end">
            <span className="layout-option-label">Ocultar barra no desktop</span>
            <button
              type="button"
              role="switch"
              aria-checked={autoHideBar}
              className={`layout-toggle-btn layout-toggle-btn--switch ${autoHideBar ? "active" : ""}`}
              onClick={() => onAutoHideBarChange(!autoHideBar)}
              title="Recolhe a barra e a revela ao encostar o mouse na borda"
            >
              <span className="layout-toggle-switch" aria-hidden="true" />
            </button>
          </div>
        )}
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
