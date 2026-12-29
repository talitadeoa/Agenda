import type { Dispatch, ReactNode, SetStateAction } from "react";
import type {
  CalendarViewRange,
  CheckboxStyle,
  FarolPrefs,
  PrimaryView,
  ThemeName,
} from "@shared/types";

export interface UiSettingsProviderProps {
  children: ReactNode;
}

export interface UiSettingsContextValue {
  theme: ThemeName;
  lightTheme: ThemeName | null;
  darkTheme: ThemeName | null;
  toggleTheme: (theme: ThemeName) => void;
  clearThemePrefs: () => void;
  checkboxStyle: CheckboxStyle;
  setCheckboxStyle: Dispatch<SetStateAction<CheckboxStyle>>;
  primaryView: PrimaryView;
  setPrimaryView: Dispatch<SetStateAction<PrimaryView>>;
  showMoonPhase: boolean;
  setShowMoonPhase: Dispatch<SetStateAction<boolean>>;
  calendarRange: CalendarViewRange;
  setCalendarRange: Dispatch<SetStateAction<CalendarViewRange>>;
  farolPrefs: FarolPrefs;
}
