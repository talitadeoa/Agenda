import type {
  BarOrientation,
  CalendarViewRange,
  CheckboxStyle,
  PrimaryView,
  ThemeName,
  ThemePrefs,
} from "@shared/types";
import type { SettingsState } from "./state";

export type SettingsAction =
  | { type: "settings/setTheme"; payload: ThemeName }
  | { type: "settings/setThemePrefs"; payload: ThemePrefs }
  | { type: "settings/setCheckboxStyle"; payload: CheckboxStyle }
  | { type: "settings/setBarOrientation"; payload: BarOrientation }
  | { type: "settings/setPrimaryView"; payload: PrimaryView }
  | { type: "settings/setShowMoonPhase"; payload: boolean }
  | { type: "settings/setCalendarRange"; payload: CalendarViewRange }
  | { type: "settings/patchState"; payload: Partial<SettingsState> };

export const settingsActions = {
  setTheme(theme: ThemeName): SettingsAction {
    return { type: "settings/setTheme", payload: theme };
  },
  setThemePrefs(themePrefs: ThemePrefs): SettingsAction {
    return { type: "settings/setThemePrefs", payload: themePrefs };
  },
  setCheckboxStyle(checkboxStyle: CheckboxStyle): SettingsAction {
    return { type: "settings/setCheckboxStyle", payload: checkboxStyle };
  },
  setBarOrientation(barOrientation: BarOrientation): SettingsAction {
    return { type: "settings/setBarOrientation", payload: barOrientation };
  },
  setPrimaryView(primaryView: PrimaryView): SettingsAction {
    return { type: "settings/setPrimaryView", payload: primaryView };
  },
  setShowMoonPhase(showMoonPhase: boolean): SettingsAction {
    return { type: "settings/setShowMoonPhase", payload: showMoonPhase };
  },
  setCalendarRange(calendarRange: CalendarViewRange): SettingsAction {
    return { type: "settings/setCalendarRange", payload: calendarRange };
  },
  patchState(patch: Partial<SettingsState>): SettingsAction {
    return { type: "settings/patchState", payload: patch };
  },
};
