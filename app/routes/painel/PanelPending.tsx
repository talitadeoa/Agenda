import type { BacklogItem, CheckboxStyle } from "@shared/types";
import { BacklogItemComponent } from "~/components/BacklogItem";
import type { PanelPendingState } from "./panelViewModel";
import { PanelPendingToggle } from "./PanelPendingToggle";

interface PanelPendingProps {
  pending: PanelPendingState;
  loaded: boolean;
  checkboxStyle: CheckboxStyle;
  isOpen: boolean;
  onToggle: () => void;
  moveTargetLabel: string;
  focusedBacklogId: string | null;
  onFocusedBacklog: (id: string | null) => void;
  onUpdateBacklog: (id: string, updates: Partial<BacklogItem>) => void;
  onMoveToSelectedDate: (id: string) => void;
  onAddBacklog: (afterId?: string) => void;
  onRemoveBacklog: (id: string) => void;
}

export function PanelPending({
  pending,
  loaded,
  checkboxStyle,
  isOpen,
  onToggle,
  moveTargetLabel,
  focusedBacklogId,
  onFocusedBacklog,
  onUpdateBacklog,
  onMoveToSelectedDate,
  onAddBacklog,
  onRemoveBacklog,
}: PanelPendingProps) {
  return (
    <aside
      className="panel-pending-card"
      data-open={isOpen ? "true" : "false"}
      aria-label="Pendências"
    >
      <header className="panel-pending-head">
        <PanelPendingToggle
          open={isOpen}
          count={pending.openCount}
          loaded={loaded}
          onToggle={onToggle}
        />
        <button
          type="button"
          className="panel-add-btn panel-pending-add"
          onClick={() => onAddBacklog()}
          disabled={!loaded}
          title="Adicionar pendência"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          <span>Nova</span>
        </button>
      </header>

      <div
        id="panel-pending-body"
        className="panel-pending-body"
        aria-hidden={!isOpen}
        inert={isOpen ? undefined : true}
      >
        <div className="panel-pending-body-inner">
          <div className="panel-pending-content">
            <span className="panel-card-meta panel-pending-meta">
              {pending.openCount} aberta{pending.openCount === 1 ? "" : "s"}
              {pending.totalCount > 0 ? ` de ${pending.totalCount}` : ""}
            </span>

            {!loaded ? (
              <p className="panel-loading">Carregando pendências…</p>
            ) : pending.totalCount === 0 ? (
              <p className="panel-empty">Nenhuma pendência.</p>
            ) : (
              <ul className="panel-pending-list" aria-label="Pendências">
                {pending.items.map((item) => (
                  <li key={item.id} className="panel-pending-item">
                    {item.projectName && (
                      <span
                        className="panel-pending-project"
                        data-project-color={
                          item.projectColor !== null
                            ? item.projectColor
                            : undefined
                        }
                      >
                        <span
                          className="panel-pending-project-dot"
                          aria-hidden="true"
                        />
                        {item.projectName}
                      </span>
                    )}
                    <BacklogItemComponent
                      item={item}
                      onUpdate={(updates) =>
                        onUpdateBacklog(item.id, updates)
                      }
                      onMoveToNotes={() => onMoveToSelectedDate(item.id)}
                      moveToNotesTitle={
                        item.projectId
                          ? `Agendar para ${moveTargetLabel}`
                          : `Mover para ${moveTargetLabel}`
                      }
                      onAddAfter={() => onAddBacklog(item.id)}
                      onRemove={() => onRemoveBacklog(item.id)}
                      checkboxStyle={checkboxStyle}
                      shouldFocus={focusedBacklogId === item.id}
                      onFocused={() => onFocusedBacklog(null)}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
}
