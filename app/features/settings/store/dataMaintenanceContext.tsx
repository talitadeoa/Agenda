import {
  createContext,
  useCallback,
  useContext,
  useMemo,
} from "react";
import type { NoteBlock } from "@shared/types";
import { formatDateForURL } from "@shared/utils/dateUtils";
import { clearAgendaLocalData } from "@shared/utils/privacy";
import { useBacklog } from "@features/backlog";
import { useDayMood } from "@features/dayMood";
import { useMetas } from "@features/metas";
import { useProjects } from "@features/projects";
import { useFeatureRuntime } from "@features/providers/FeatureRuntime";
import { useRoutines } from "@features/routines";
import { buildDatabaseExportCsv } from "@features/settings/services/databaseTransfer";
import {
  runClearDatabaseFlow,
  runImportDatabaseFlow,
} from "@features/settings/services/dataMaintenanceFlow";
import { collectNotesByDateFromStorage } from "./modules/dataMaintenance";
import type {
  DataMaintenanceContextValue,
  DataMaintenanceProviderProps,
} from "./contracts";

const DataMaintenanceContext = createContext<
  DataMaintenanceContextValue | undefined
>(undefined);

export function assertDataMaintenanceContext(
  context: DataMaintenanceContextValue | undefined,
): DataMaintenanceContextValue {
  if (!context) {
    throw new Error(
      "Database hooks must be used within DataMaintenanceProvider",
    );
  }
  return context;
}

export function DataMaintenanceProvider({
  children,
}: DataMaintenanceProviderProps) {
  const { routines } = useRoutines();
  const { backlog } = useBacklog();
  const { metas } = useMetas();
  const { projects } = useProjects();
  const { byDate, history } = useDayMood();
  const { notifyFeedback, requestRefresh } = useFeatureRuntime();

  const exportDatabase = useCallback(() => {
    try {
      const notesByDate = collectNotesByDateFromStorage(
        localStorage,
      ) as Record<string, NoteBlock[]>;

      const dataStr = buildDatabaseExportCsv({
        routines,
        backlog,
        notesByDate,
        metas,
        dayMoods: Object.values(byDate),
        dayMoodHistory: history,
        projects,
      });
      const blob = new Blob([dataStr], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `Agenda_backup_${formatDateForURL(new Date())}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      notifyFeedback({
        level: "success",
        message: "Backup CSV exportado com sucesso.",
      });
    } catch (error) {
      console.error("Export failed:", error);
      notifyFeedback({
        level: "error",
        message: "Falha ao exportar banco de dados.",
      });
    }
  }, [routines, backlog, metas, projects, byDate, history, notifyFeedback]);

  const importDatabase = useCallback(
    async (file: File) => {
      const text = await file.text();
      await runImportDatabaseFlow({
        csvText: text,
        storage: localStorage,
        notifyFeedback,
        requestRefresh,
      });
    },
    [notifyFeedback, requestRefresh],
  );

  const clearDatabase = useCallback(() => {
    runClearDatabaseFlow({
      clearData: clearAgendaLocalData,
      notifyFeedback,
      requestRefresh,
    });
  }, [notifyFeedback, requestRefresh]);

  const value = useMemo<DataMaintenanceContextValue>(
    () => ({
      exportDatabase,
      importDatabase,
      clearDatabase,
    }),
    [exportDatabase, importDatabase, clearDatabase],
  );

  return (
    <DataMaintenanceContext.Provider value={value}>
      {children}
    </DataMaintenanceContext.Provider>
  );
}

export function useDataMaintenanceContext() {
  return assertDataMaintenanceContext(useContext(DataMaintenanceContext));
}
