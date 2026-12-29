import type {
  CalendarViewRange,
  CheckboxStyle,
  FarolPrefs,
  PrimaryView,
  ThemeName,
} from "@shared/types";
import { DEFAULT_FAROL_PREFS } from "@shared/constants/farol";

export interface SettingsState {
  theme: ThemeName;
  lightTheme: ThemeName | null;
  darkTheme: ThemeName | null;
  themePrefsUpdatedAt: string | null;
  checkboxStyle: CheckboxStyle;
  primaryView: PrimaryView;
  showMoonPhase: boolean;
  calendarRange: CalendarViewRange;
  farolPrefs: FarolPrefs;
}

export const initialSettingsState: SettingsState = {
  theme: "crystal",
  lightTheme: null,
  darkTheme: null,
  themePrefsUpdatedAt: null,
  checkboxStyle: "bold",
  primaryView: "notes",
  showMoonPhase: false,
  calendarRange: "month",
  farolPrefs: DEFAULT_FAROL_PREFS,
};
