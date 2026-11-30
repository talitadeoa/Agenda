import type { InteractionSurface } from "./state";

export type SurfaceName = Exclude<InteractionSurface, null>;

export type InteractionAction =
  | { type: "interaction/setActiveSurface"; payload: InteractionSurface }
  | { type: "interaction/openSurface"; payload: SurfaceName }
  | { type: "interaction/closeSurface"; payload?: SurfaceName }
  | { type: "interaction/toggleSurface"; payload: SurfaceName }
  | { type: "interaction/resetSurfaceState" };

export const interactionActions = {
  setActiveSurface(surface: InteractionSurface): InteractionAction {
    return { type: "interaction/setActiveSurface", payload: surface };
  },
  openSurface(surface: SurfaceName): InteractionAction {
    return { type: "interaction/openSurface", payload: surface };
  },
  closeSurface(surface?: SurfaceName): InteractionAction {
    return { type: "interaction/closeSurface", payload: surface };
  },
  toggleSurface(surface: SurfaceName): InteractionAction {
    return { type: "interaction/toggleSurface", payload: surface };
  },
  resetSurfaceState(): InteractionAction {
    return { type: "interaction/resetSurfaceState" };
  },
};
