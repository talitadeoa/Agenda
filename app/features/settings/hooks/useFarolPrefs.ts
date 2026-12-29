import { useUiSettingsContext } from "@features/settings/store";

export function useFarolPrefs() {
  return useUiSettingsContext().farolPrefs;
}
