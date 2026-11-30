import type {
  ComponentProps,
  PointerEvent as ReactPointerEvent,
  ReactNode,
} from "react";
import type { AgendaTab } from "@shared/types";
import { AutoHideBar } from "~/components/AutoHideBar";
import { Header } from "~/components/Header";
import { ResizeDivider } from "~/components/ResizeDivider";
import { CalendarView } from "~/components/CalendarView";
import { PagesView } from "~/components/PagesView";
import { BacklogSidebar } from "~/components/BacklogSidebar";

type HeaderProps = ComponentProps<typeof Header>;
type CalendarViewProps = ComponentProps<typeof CalendarView>;
type PagesViewProps = ComponentProps<typeof PagesView>;
type BacklogSidebarProps = Omit<ComponentProps<typeof BacklogSidebar>, "isOpen">;

interface ResizablePanelState {
  width: number;
  isResizing: boolean;
  startResize: (e: ReactPointerEvent) => void;
  resetWidth: () => void;
}

export interface DesktopShellProps {
  showHeader: boolean;
  /** Recolhe a barra do topo e a revela ao encostar o ponteiro no topo. */
  autoHideHeader: boolean;
  headerProps: HeaderProps;
  isPagesMode: boolean;
  activeTab: AgendaTab;
  primaryView: string;
  calendarMode: "classic" | "lunar";
  leftPanel: ResizablePanelState;
  rightPanel: ResizablePanelState;
  showResizeDividers: boolean;
  calendarContent: ReactNode;
  notesContent: ReactNode;
  calendarViewProps: CalendarViewProps;
  pagesViewProps: PagesViewProps;
  backlogList: ReactNode;
  backlogSidebarProps: BacklogSidebarProps;
}

export function DesktopShell({
  showHeader,
  autoHideHeader,
  headerProps,
  isPagesMode,
  activeTab,
  primaryView,
  calendarMode,
  leftPanel,
  rightPanel,
  showResizeDividers,
  calendarContent,
  notesContent,
  calendarViewProps,
  pagesViewProps,
  backlogList,
  backlogSidebarProps,
}: DesktopShellProps) {
  return (
    <>
      {showHeader && (
        <AutoHideBar orientation="horizontal" enabled={autoHideHeader}>
          <Header {...headerProps} />
        </AutoHideBar>
      )}

      <div className={`flex flex-1 overflow-hidden ${isPagesMode ? "pages-body" : ""}`}>
        {activeTab === "calendar" && primaryView === "notes" && (
          <aside
            className={`sidebar-left ${calendarMode === "lunar" ? "lunar-mode" : ""}`}
            style={{ width: leftPanel.width, minWidth: leftPanel.width, maxWidth: leftPanel.width }}
          >
            {calendarContent}
          </aside>
        )}

        {showResizeDividers && (
          <ResizeDivider
            onPointerDown={leftPanel.startResize}
            isResizing={leftPanel.isResizing}
            onDoubleClick={leftPanel.resetWidth}
          />
        )}

        <main className={`main-content ${isPagesMode ? "pages-main" : ""}`}>
          {activeTab === "calendar" && primaryView === "notes" && (
            <div className="Agenda-notes-shell">
              {notesContent}
            </div>
          )}

          {activeTab === "calendar" && primaryView === "calendar" && (
            <CalendarView {...calendarViewProps} />
          )}

          {activeTab === "pages" && (
            <div className="pages-shell">
              <PagesView {...pagesViewProps} />
              <aside className="pages-backlog">
                <div className="pages-backlog-header">
                  <h2 className="pages-backlog-title">Pendências</h2>
                  <button
                    type="button"
                    className="icon-btn"
                    title="Adicionar pendência"
                    aria-label="Adicionar pendência"
                    onClick={() => { void backlogSidebarProps.onAddBacklogItem(); }}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                      <line x1="12" y1="5" x2="12" y2="19" />
                      <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                  </button>
                </div>
                <div className="pages-backlog-list">
                  {backlogList}
                </div>
              </aside>
            </div>
          )}
        </main>

        {showResizeDividers && (
          <ResizeDivider
            onPointerDown={rightPanel.startResize}
            isResizing={rightPanel.isResizing}
            onDoubleClick={rightPanel.resetWidth}
          />
        )}

        <BacklogSidebar
          {...backlogSidebarProps}
          isOpen={activeTab === "calendar" && primaryView === "notes"}
        />
      </div>
    </>
  );
}
