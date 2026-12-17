import { useUiSettingsContext } from "@features/settings/store";

export function useUiSettings() {
  const {
    primaryView,
    setPrimaryView,
    calendarRange,
    setCalendarRange,
  } = useUiSettingsContext();

  return {
    primaryView,
    setPrimaryView,
    calendarRange,
    setCalendarRange,
  };
}
