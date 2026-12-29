export { SettingsProvider } from "./context";
export {
  UiSettingsProvider,
  useUiSettingsContext,
  assertUiSettingsContext,
} from "./uiContext";
export {
  DataMaintenanceProvider,
  useDataMaintenanceContext,
  assertDataMaintenanceContext,
} from "./dataMaintenanceContext";
export type {
  SettingsContextValue,
  SettingsProviderProps,
  UiSettingsContextValue,
  UiSettingsProviderProps,
  DataMaintenanceContextValue,
  DataMaintenanceProviderProps,
} from "./contracts";

export { settingsReducer } from "./reducer";
export { settingsActions } from "./actions";
export type { SettingsAction } from "./actions";

export { initialSettingsState } from "./state";
export type { SettingsState } from "./state";

export {
  selectTheme,
  selectCheckboxStyle,
  selectPrimaryView,
  selectShowMoonPhase,
  selectThemePrefs,
  selectThemePrefsUpdatedAt,
  selectFarolPrefs,
} from "./selectors";
