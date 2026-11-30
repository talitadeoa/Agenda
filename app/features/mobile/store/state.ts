import type { InteractionSurface } from "@features/interaction";

export type MobileSheet = InteractionSurface;

/**
 * Formato da folha da semana mobile:
 * - `time-blocking` (padrão): grade de horários com os blocos da semana;
 * - `list`: lista de dias do mês (a visualização semanal anterior).
 * O calendário (toque na data) sempre abre a grade; a lista fica no ícone ao
 * lado do botão de calendário.
 */
export type MobileWeekLayout = "time-blocking" | "list";

export interface MobileState {
  mobileBacklogRatio: number;
  swipedPageId: string | null;
  pageToDelete: string | null;
  mobileWeekLayout: MobileWeekLayout;
}

export const initialMobileState: MobileState = {
  mobileBacklogRatio: 0.46,
  swipedPageId: null,
  pageToDelete: null,
  mobileWeekLayout: "time-blocking",
};
