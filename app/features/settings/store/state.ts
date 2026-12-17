import type {
  CalendarViewRange,
  CheckboxStyle,
  PrimaryView,
  ThemeName,
} from "@shared/types";

export interface SettingsState {
  theme: ThemeName;
  lightTheme: ThemeName | null;
  darkTheme: ThemeName | null;
  themePrefsUpdatedAt: string | null;
  checkboxStyle: CheckboxStyle;
  primaryView: PrimaryView;
  showMoonPhase: boolean;
  calendarRange: CalendarViewRange;
}

export const initialSettingsState: SettingsState = {
  theme: "paper",
  lightTheme: null,
  darkTheme: null,
  themePrefsUpdatedAt: null,
  checkboxStyle: "minimal",
  primaryView: "notes",
  showMoonPhase: false,
  calendarRange: "month",
};
