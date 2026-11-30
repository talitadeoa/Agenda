export type FeatureFeedbackLevel = "success" | "error" | "info";

export interface FeatureFeedbackMessage {
  id: number;
  level: FeatureFeedbackLevel;
  message: string;
}

export interface FeatureRuntimeState {
  refreshToken: number;
  feedback: FeatureFeedbackMessage | null;
}

export type FeatureRuntimeAction =
  | {
      type: "runtime/notify";
      payload: { level: FeatureFeedbackLevel; message: string };
    }
  | { type: "runtime/dismissFeedback" }
  | { type: "runtime/requestRefresh" };

export const initialFeatureRuntimeState: FeatureRuntimeState = {
  refreshToken: 0,
  feedback: null,
};

export const featureRuntimeActions = {
  notify(payload: {
    level: FeatureFeedbackLevel;
    message: string;
  }): FeatureRuntimeAction {
    return { type: "runtime/notify", payload };
  },
  dismissFeedback(): FeatureRuntimeAction {
    return { type: "runtime/dismissFeedback" };
  },
  requestRefresh(): FeatureRuntimeAction {
    return { type: "runtime/requestRefresh" };
  },
};

export function featureRuntimeReducer(
  state: FeatureRuntimeState,
  action: FeatureRuntimeAction,
): FeatureRuntimeState {
  switch (action.type) {
    case "runtime/notify":
      return {
        ...state,
        feedback: {
          id: (state.feedback?.id ?? 0) + 1,
          level: action.payload.level,
          message: action.payload.message,
        },
      };
    case "runtime/dismissFeedback":
      if (!state.feedback) return state;
      return {
        ...state,
        feedback: null,
      };
    case "runtime/requestRefresh":
      return {
        ...state,
        refreshToken: state.refreshToken + 1,
      };
    default:
      return state;
  }
}
