import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  type ReactNode,
} from "react";
import {
  featureRuntimeActions,
  featureRuntimeReducer,
  initialFeatureRuntimeState,
  type FeatureFeedbackLevel,
  type FeatureFeedbackMessage,
} from "./runtimeState";

interface FeatureRuntimeProviderProps {
  children: ReactNode;
}

interface FeatureRuntimeContextValue {
  refreshToken: number;
  feedback: FeatureFeedbackMessage | null;
  notifyFeedback: (payload: {
    level: FeatureFeedbackLevel;
    message: string;
  }) => void;
  dismissFeedback: () => void;
  requestRefresh: () => void;
}

const FeatureRuntimeContext = createContext<FeatureRuntimeContextValue | undefined>(
  undefined,
);

export function assertFeatureRuntimeContext(
  context: FeatureRuntimeContextValue | undefined,
): FeatureRuntimeContextValue {
  if (!context) {
    throw new Error(
      "FeatureRuntime hooks must be used within FeatureRuntimeProvider",
    );
  }

  return context;
}

function getFeedbackStyle(level: FeatureFeedbackLevel) {
  if (level === "error") {
    return "border-red-300 bg-red-50 text-red-800";
  }
  if (level === "success") {
    return "border-emerald-300 bg-emerald-50 text-emerald-800";
  }
  return "border-blue-300 bg-blue-50 text-blue-800";
}

function RuntimeFeedbackToast({
  feedback,
  onDismiss,
}: {
  feedback: FeatureFeedbackMessage | null;
  onDismiss: () => void;
}) {
  if (!feedback) return null;

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[1200] w-full max-w-sm px-4 sm:px-0">
      <div
        role="status"
        aria-live="polite"
        className={`pointer-events-auto rounded-lg border px-4 py-3 shadow-lg ${getFeedbackStyle(feedback.level)}`}
      >
        <div className="flex items-start gap-3">
          <p className="flex-1 text-sm font-medium">{feedback.message}</p>
          <button
            type="button"
            className="rounded px-2 py-1 text-xs font-semibold opacity-75 hover:opacity-100"
            onClick={onDismiss}
            aria-label="Fechar aviso"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}

export function FeatureRuntimeProvider({ children }: FeatureRuntimeProviderProps) {
  const [state, dispatch] = useReducer(
    featureRuntimeReducer,
    initialFeatureRuntimeState,
  );

  const notifyFeedback = useCallback(
    (payload: { level: FeatureFeedbackLevel; message: string }) => {
      dispatch(featureRuntimeActions.notify(payload));
    },
    [],
  );

  const dismissFeedback = useCallback(() => {
    dispatch(featureRuntimeActions.dismissFeedback());
  }, []);

  const requestRefresh = useCallback(() => {
    dispatch(featureRuntimeActions.requestRefresh());
  }, []);

  useEffect(() => {
    if (!state.feedback) return;

    const timer = setTimeout(() => {
      dispatch(featureRuntimeActions.dismissFeedback());
    }, 3600);

    return () => clearTimeout(timer);
  }, [state.feedback?.id, state.feedback]);

  const value = useMemo<FeatureRuntimeContextValue>(
    () => ({
      refreshToken: state.refreshToken,
      feedback: state.feedback,
      notifyFeedback,
      dismissFeedback,
      requestRefresh,
    }),
    [
      state.refreshToken,
      state.feedback,
      notifyFeedback,
      dismissFeedback,
      requestRefresh,
    ],
  );

  return (
    <FeatureRuntimeContext.Provider value={value}>
      {children}
      <RuntimeFeedbackToast feedback={state.feedback} onDismiss={dismissFeedback} />
    </FeatureRuntimeContext.Provider>
  );
}

export function useFeatureRuntime() {
  return assertFeatureRuntimeContext(useContext(FeatureRuntimeContext));
}
