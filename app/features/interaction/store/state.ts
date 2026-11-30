export type InteractionSurface = "menu" | "week" | "calendar" | "pages" | "backlog" | null;

export interface InteractionState {
  activeSurface: InteractionSurface;
  /** Surface kept visible underneath the backlog sheet while it is open. */
  previousSurface: InteractionSurface;
}

export const initialInteractionState: InteractionState = {
  activeSurface: null,
  previousSurface: null,
};
