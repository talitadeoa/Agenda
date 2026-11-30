import type {
  DataMaintenanceContextValue,
  SettingsContextValue,
  SettingsProviderProps,
  UiSettingsContextValue,
} from "./contracts";
import {
  DataMaintenanceProvider,
} from "./dataMaintenanceContext";
import {
  UiSettingsProvider,
} from "./uiContext";

export function composeSettingsContextValue(
  uiSettings: UiSettingsContextValue,
  dataMaintenance: DataMaintenanceContextValue,
): SettingsContextValue {
  return {
    ...uiSettings,
    ...dataMaintenance,
  };
}

export function SettingsProvider({ children }: SettingsProviderProps) {
  return (
    <UiSettingsProvider>
      <DataMaintenanceProvider>{children}</DataMaintenanceProvider>
    </UiSettingsProvider>
  );
}

export function assertSettingsContext(
  context: SettingsContextValue | undefined,
): SettingsContextValue {
  if (!context) {
    throw new Error("Settings hooks must be used within a SettingsProvider");
  }
  return context;
}
