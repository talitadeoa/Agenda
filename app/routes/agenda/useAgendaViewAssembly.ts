import type { AgendaTab, PrimaryView } from "@shared/types";
import {
  buildAgendaLayoutClasses,
  shouldShowMobileAgendaShell,
  shouldShowResizeDividers,
} from "./layout";

type AgendaModalVariant = "screen" | "modal";

interface CreateAgendaLayoutStateParams {
  activeTab: AgendaTab;
  primaryView: PrimaryView;
  isMobile: boolean;
}

export function createAgendaLayoutState({
  activeTab,
  primaryView,
  isMobile,
}: CreateAgendaLayoutStateParams) {
  const isPagesMode = activeTab === "pages";
  const isProjectsMode = activeTab === "projects";
  const isVerticalLayout = !isMobile;
  const showMobileAgendaShell = shouldShowMobileAgendaShell({
    isMobile,
    activeTab,
    primaryView,
  });
  const showResizeDividers = shouldShowResizeDividers({
    isMobile,
    activeTab,
    primaryView,
  });
  const layoutClasses = buildAgendaLayoutClasses({
    isPagesMode,
    isProjectsMode,
    isVerticalLayout,
    isMobile,
  });

  return {
    isPagesMode,
    isProjectsMode,
    isVerticalLayout,
    showMobileAgendaShell,
    showResizeDividers,
    layoutClasses,
  };
}

interface CreateAgendaModalPropsParams<
  TRoutine,
  TOnAddRoutine extends (...args: any[]) => any,
  TOnRemoveRoutine extends (...args: any[]) => any,
  TOnUpdateRoutine extends (...args: any[]) => any,
  TOnReorderRoutine extends (...args: any[]) => any,
> {
  isMobile: boolean;
  routines: TRoutine[];
  onAddRoutine: TOnAddRoutine;
  onRemoveRoutine: TOnRemoveRoutine;
  onUpdateRoutine: TOnUpdateRoutine;
  onReorderRoutine: TOnReorderRoutine;
  onCloseRoutines: () => void;
}

export function createAgendaModalProps<
  TRoutine,
  TOnAddRoutine extends (...args: any[]) => any,
  TOnRemoveRoutine extends (...args: any[]) => any,
  TOnUpdateRoutine extends (...args: any[]) => any,
  TOnReorderRoutine extends (...args: any[]) => any,
>({
  isMobile,
  routines,
  onAddRoutine,
  onRemoveRoutine,
  onUpdateRoutine,
  onReorderRoutine,
  onCloseRoutines,
}: CreateAgendaModalPropsParams<
  TRoutine,
  TOnAddRoutine,
  TOnRemoveRoutine,
  TOnUpdateRoutine,
  TOnReorderRoutine
>) {
  const variant: AgendaModalVariant = isMobile ? "screen" : "modal";

  const routinesModalProps = {
    routines,
    onAddRoutine,
    onRemoveRoutine,
    onUpdateRoutine,
    onReorderRoutine,
    onClose: onCloseRoutines,
    variant,
  };

  return routinesModalProps;
}
