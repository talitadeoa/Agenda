import { useDataMaintenanceContext } from "@features/settings/store";

export function useDatabase() {
  const { exportDatabase, importDatabase, clearDatabase } =
    useDataMaintenanceContext();
  return { exportDatabase, importDatabase, clearDatabase };
}
