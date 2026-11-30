import type { Dispatch, ReactNode, SetStateAction } from "react";
import type {
  BarOrientation,
  CalendarViewRange,
  CheckboxStyle,
  PrimaryView,
  ThemeName,
} from "@shared/types";

export interface SettingsProviderProps {
  children: ReactNode;
}

export interface UiSettingsProviderProps {
  children: ReactNode;
}

export interface DataMaintenanceProviderProps {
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
  barOrientation: BarOrientation;
  setBarOrientation: Dispatch<SetStateAction<BarOrientation>>;
  primaryView: PrimaryView;
  setPrimaryView: Dispatch<SetStateAction<PrimaryView>>;
  showMoonPhase: boolean;
  setShowMoonPhase: Dispatch<SetStateAction<boolean>>;
  calendarRange: CalendarViewRange;
  setCalendarRange: Dispatch<SetStateAction<CalendarViewRange>>;
}

export interface DataMaintenanceContextValue {
  exportDatabase: () => void;
  importDatabase: (file: File) => Promise<void>;
  clearDatabase: () => void;
}

export type SettingsContextValue = UiSettingsContextValue &
  DataMaintenanceContextValue;
