import type { SettingsState } from "./state";

export function selectTheme(state: SettingsState) {
  return state.theme;
}

export function selectLightTheme(state: SettingsState) {
  return state.lightTheme;
}

export function selectDarkTheme(state: SettingsState) {
  return state.darkTheme;
}

export function selectCheckboxStyle(state: SettingsState) {
  return state.checkboxStyle;
}

export function selectBarOrientation(state: SettingsState) {
  return state.barOrientation;
}

export function selectPrimaryView(state: SettingsState) {
  return state.primaryView;
}

export function selectShowMoonPhase(state: SettingsState) {
  return state.showMoonPhase;
}

export function selectThemePrefsUpdatedAt(state: SettingsState) {
  return state.themePrefsUpdatedAt;
}

export function selectThemePrefs(state: SettingsState) {
  return {
    lightTheme: state.lightTheme,
    darkTheme: state.darkTheme,
    updatedAt: state.themePrefsUpdatedAt,
  };
}

export function selectCalendarRange(state: SettingsState) {
  return state.calendarRange;
}
