import type { SettingsAction } from "./actions";
import type { SettingsState } from "./state";

export function settingsReducer(
  state: SettingsState,
  action: SettingsAction,
): SettingsState {
  switch (action.type) {
    case "settings/setTheme":
      return {
        ...state,
        theme: action.payload,
      };
    case "settings/setThemePrefs":
      return {
        ...state,
        lightTheme: action.payload.lightTheme,
        darkTheme: action.payload.darkTheme,
        themePrefsUpdatedAt: action.payload.updatedAt,
      };
    case "settings/setCheckboxStyle":
      return {
        ...state,
        checkboxStyle: action.payload,
      };
    case "settings/setBarOrientation":
      return {
        ...state,
        barOrientation: action.payload,
      };
    case "settings/setPrimaryView":
      return {
        ...state,
        primaryView: action.payload,
      };
    case "settings/setShowMoonPhase":
      return {
        ...state,
        showMoonPhase: action.payload,
      };
    case "settings/setCalendarRange":
      return {
        ...state,
        calendarRange: action.payload,
      };
    case "settings/patchState":
      return {
        ...state,
        ...action.payload,
      };
    default:
      return state;
  }
}
