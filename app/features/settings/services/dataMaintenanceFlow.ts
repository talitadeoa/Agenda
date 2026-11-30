import { parseDatabaseImportCsv } from "@features/settings/services/databaseTransfer";
import {
  applyImportedDatabaseToStorage,
  type StorageLike,
} from "@features/settings/store/modules/dataMaintenance";
import type { FeatureFeedbackLevel } from "@features/providers/runtimeState";

interface RuntimeCallbacks {
  notifyFeedback: (payload: {
    level: FeatureFeedbackLevel;
    message: string;
  }) => void;
  requestRefresh: () => void;
}

interface ImportFlowParams extends RuntimeCallbacks {
  csvText: string;
  storage: StorageLike;
}

interface ClearFlowParams extends RuntimeCallbacks {
  clearData: () => void;
}

export async function runImportDatabaseFlow({
  csvText,
  storage,
  notifyFeedback,
  requestRefresh,
}: ImportFlowParams): Promise<void> {
  const text = String(csvText ?? "").replace(/^\uFEFF/, "");
  if (!text.trim()) {
    notifyFeedback({
      level: "error",
      message: "Arquivo CSV vazio.",
    });
    return;
  }

  try {
    const parsed = parseDatabaseImportCsv(text);
    applyImportedDatabaseToStorage(storage, parsed);
    requestRefresh();
    notifyFeedback({
      level: "success",
      message: "Banco de dados importado com sucesso.",
    });
  } catch {
    notifyFeedback({
      level: "error",
      message: "Formato de arquivo CSV inválido.",
    });
  }
}

export function runClearDatabaseFlow({
  clearData,
  notifyFeedback,
  requestRefresh,
}: ClearFlowParams): void {
  try {
    clearData();
    requestRefresh();
    notifyFeedback({
      level: "success",
      message: "Dados locais removidos com sucesso.",
    });
  } catch {
    notifyFeedback({
      level: "error",
      message: "Falha ao limpar dados locais.",
    });
  }
}
