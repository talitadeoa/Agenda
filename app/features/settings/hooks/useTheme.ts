import { useUiSettingsContext } from "@features/settings/store";

export function useTheme() {
  const {
    theme,
    lightTheme,
    darkTheme,
    toggleTheme,
    clearThemePrefs,
    checkboxStyle,
    setCheckboxStyle,
    showMoonPhase,
    setShowMoonPhase,
  } = useUiSettingsContext();

  const isThemeSelected = (candidate: string) =>
    candidate === lightTheme || candidate === darkTheme;

  return {
    theme,
    lightTheme,
    darkTheme,
    toggleTheme,
    clearThemePrefs,
    isThemeSelected,
    checkboxStyle,
    setCheckboxStyle,
    showMoonPhase,
    setShowMoonPhase,
  };
}
