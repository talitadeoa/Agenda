import type { BacklogItem, CheckboxStyle } from "@shared/types";
import { BacklogItemComponent } from "~/components/BacklogItem";

interface BacklogSidebarProps {
    backlog: BacklogItem[];
    onUpdateBacklog: (id: string, updates: Partial<BacklogItem>) => void;
    onMoveToNotes: (id: string) => void;
    onAddBacklogItem: (afterId?: string, initial?: Partial<BacklogItem>) => Promise<string> | string;
    onRemoveBacklogItem: (id: string) => void;
    checkboxStyle: CheckboxStyle;
    isOpen: boolean;
    focusedBacklogId?: string | null;
    onFocused?: (id: string | null) => void;
    width?: number;
}

export function BacklogSidebar({
    backlog,
    onUpdateBacklog,
    onMoveToNotes,
    onAddBacklogItem,
    onRemoveBacklogItem,
    checkboxStyle,
    isOpen,
    focusedBacklogId,
    onFocused,
    width,
}: BacklogSidebarProps) {
    if (!isOpen) return null;

    const backlogList = backlog.map((item) => (
        <BacklogItemComponent
            key={item.id}
            item={item}
            onUpdate={(updates) => onUpdateBacklog(item.id, updates)}
            onMoveToNotes={() => onMoveToNotes(item.id)}
            onAddAfter={() => onAddBacklogItem(item.id)}
            onRemove={() => onRemoveBacklogItem(item.id)}
            checkboxStyle={checkboxStyle}
            shouldFocus={focusedBacklogId === item.id}
            onFocused={() => onFocused?.(null)}
        />
    ));

    const sidebarStyle = width
        ? { width, minWidth: width, maxWidth: width }
        : undefined;

    return (
        <aside className="sidebar-right hidden md:flex flex-col" style={sidebarStyle}>
            <div className="p-4 md:p-6 border-t md:border-t-0 md:border-l border-theme-border flex-1 overflow-y-auto flex flex-col">
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-base md:text-lg font-semibold text-theme-text-primary">Pendências</h2>
                    <button
                        type="button"
                        className="icon-btn"
                        title="Adicionar pendência"
                        aria-label="Adicionar pendência"
                        onClick={() => { onAddBacklogItem(); }}
                    >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <line x1="12" y1="5" x2="12" y2="19" />
                            <line x1="5" y1="12" x2="19" y2="12" />
                        </svg>
                    </button>
                </div>
                <div className="space-y-2 flex-1">
                    {backlogList}
                </div>
            </div>
        </aside>
    );
}
