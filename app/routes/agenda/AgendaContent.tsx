import {
  AutoHideBar,
  MetasModal,
  RoutinesModal,
  VerticalNav,
} from "~/components";

import { AgendaWorkspace } from "./AgendaWorkspace";
import { useAgendaController } from "./useAgendaController";

interface AgendaContentProps {
  activeTab: "calendar" | "pages" | "projects";
  routePageId?: string | null;
  routeProjectId?: string | null;
}

export function AgendaContent({
  activeTab,
  routePageId = null,
  routeProjectId = null,
}: AgendaContentProps) {
  const controller = useAgendaController({
    activeTab,
    routePageId,
    routeProjectId,
  });

  return (
    <div className={controller.layoutClasses}>
      {controller.showVerticalNav && (
        <AutoHideBar orientation="vertical" enabled={controller.autoHideBar}>
          <VerticalNav {...controller.sharedNavProps} />
        </AutoHideBar>
      )}

      <div className="layout-content">
        <AgendaWorkspace
          isMobile={controller.isMobile}
          desktopProps={controller.desktopWorkspaceProps}
          mobileProps={controller.mobileWorkspaceProps}
        />

        {controller.showRoutinesModal && (
          <RoutinesModal {...controller.routinesModalProps} />
        )}

        {controller.showMetasModal && (
          <MetasModal {...controller.metasModalProps} />
        )}
      </div>
    </div>
  );
}
