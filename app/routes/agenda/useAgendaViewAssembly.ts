import type { AgendaTab, BarOrientation, Meta, MetaPeriod, PrimaryView } from "@shared/types";
import {
  buildAgendaLayoutClasses,
  shouldShowMobileAgendaShell,
  shouldShowResizeDividers,
} from "./layout";

type AgendaModalVariant = "screen" | "modal";

interface CreateAgendaLayoutStateParams {
  activeTab: AgendaTab;
  primaryView: PrimaryView;
  barOrientation: BarOrientation;
  isMobile: boolean;
}

export function createAgendaLayoutState({
  activeTab,
  primaryView,
  barOrientation,
  isMobile,
}: CreateAgendaLayoutStateParams) {
  const isPagesMode = activeTab === "pages";
  const isProjectsMode = activeTab === "projects";
  const isVerticalLayout = barOrientation === "vertical" && !isMobile;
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
  metas: Meta[];
  onAddMeta: (text: string, period: MetaPeriod, config: Partial<Meta>) => void;
  onRemoveMeta: (id: string) => void;
  onUpdateMeta: (id: string, updates: Partial<Meta>) => void;
  onToggleMetaActive: (id: string) => void;
  onReorderMeta: (fromId: string, toId: string) => void;
  onCloseMetas: () => void;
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
  metas,
  onAddMeta,
  onRemoveMeta,
  onUpdateMeta,
  onToggleMetaActive,
  onReorderMeta,
  onCloseMetas,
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

  const metasModalProps = {
    metas,
    onAddMeta,
    onRemoveMeta,
    onUpdateMeta,
    onToggleActive: onToggleMetaActive,
    onReorderMeta,
    onClose: onCloseMetas,
    variant,
  };

  return {
    routinesModalProps,
    metasModalProps,
  };
}
