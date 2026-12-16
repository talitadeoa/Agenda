import type { BacklogItem, CheckboxStyle } from "@shared/types";
import { BacklogItemComponent } from "~/components/BacklogItem";
import type { PanelPendingState } from "./panelViewModel";

interface PanelPendingProps {
  pending: PanelPendingState;
  loaded: boolean;
  checkboxStyle: CheckboxStyle;
  isOpen: boolean;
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
      id="panel-pending-panel"
      className="panel-pending-panel"
      aria-label="Pendências"
      aria-hidden={!isOpen}
      inert={isOpen ? undefined : true}
    >
      <div className="panel-pending-inner">
        <header className="panel-pending-head">
          <div className="panel-pending-heading">
            <h2 className="panel-card-title">Pendências</h2>
            <span className="panel-card-meta">
              {pending.openCount} aberta{pending.openCount === 1 ? "" : "s"}
              {pending.totalCount > 0 ? ` de ${pending.totalCount}` : ""}
            </span>
          </div>
          <button
            type="button"
            className="panel-add-btn"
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

        {!loaded ? (
          <p className="panel-loading">Carregando pendências…</p>
        ) : pending.totalCount === 0 ? (
          <p className="panel-empty">Nenhuma pendência.</p>
        ) : (
          <div className="panel-pending-columns">
            {pending.columns.map((column, columnIndex) => (
              <ul
                key={columnIndex}
                className="panel-pending-column"
                aria-label={`Coluna ${columnIndex + 1} de pendências`}
              >
                {column.map((item) => (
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
                      onUpdate={(updates) => onUpdateBacklog(item.id, updates)}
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
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
