import { useUiSettingsContext } from "@features/settings/store";

export function useUiSettings() {
  const {
    barOrientation,
    setBarOrientation,
    primaryView,
    setPrimaryView,
    calendarRange,
    setCalendarRange,
  } = useUiSettingsContext();

  return {
    barOrientation,
    setBarOrientation,
    primaryView,
    setPrimaryView,
    calendarRange,
    setCalendarRange,
  };
}
