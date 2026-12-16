import type { BacklogItem, CheckboxStyle } from "@shared/types";
import { SwipeToDeleteRow } from "@shared/ui";
import { BacklogItemComponent } from "~/components";

interface AgendaBacklogListProps {
  backlog: BacklogItem[];
  checkboxStyle: CheckboxStyle;
  focusedBacklogId: string | null;
  setFocusedBacklogId: (id: string | null) => void;
  onUpdateBacklog: (id: string, updates: Partial<BacklogItem>) => void;
  onMoveBacklogToNotes: (id: string) => void;
  moveToNotesTitle?: string;
  onAddBacklogItem: (afterId?: string) => Promise<string | null>;
  onRemoveBacklogItem: (id: string) => void | Promise<void>;
  enableSwipeDelete?: boolean;
  swipeResetKey?: string | number | boolean;
}

export function AgendaBacklogList({
  backlog,
  checkboxStyle,
  focusedBacklogId,
  setFocusedBacklogId,
  onUpdateBacklog,
  onMoveBacklogToNotes,
  moveToNotesTitle,
  onAddBacklogItem,
  onRemoveBacklogItem,
  enableSwipeDelete = false,
  swipeResetKey,
}: AgendaBacklogListProps) {
  return backlog.map((item) => (
    enableSwipeDelete ? (
      <SwipeToDeleteRow
        key={item.id}
        onDelete={() => onRemoveBacklogItem(item.id)}
        resetKey={swipeResetKey}
      >
        <BacklogItemComponent
          item={item}
          onUpdate={(updates) => onUpdateBacklog(item.id, updates)}
          onMoveToNotes={() => onMoveBacklogToNotes(item.id)}
          moveToNotesTitle={moveToNotesTitle}
          onAddAfter={async () => {
            const newId = await onAddBacklogItem(item.id);
            if (newId) setFocusedBacklogId(newId);
          }}
          onRemove={() => onRemoveBacklogItem(item.id)}
          checkboxStyle={checkboxStyle}
          shouldFocus={focusedBacklogId === item.id}
          onFocused={() => setFocusedBacklogId(null)}
        />
      </SwipeToDeleteRow>
    ) : (
      <BacklogItemComponent
        key={item.id}
        item={item}
        onUpdate={(updates) => onUpdateBacklog(item.id, updates)}
        onMoveToNotes={() => onMoveBacklogToNotes(item.id)}
        moveToNotesTitle={moveToNotesTitle}
        onAddAfter={async () => {
          const newId = await onAddBacklogItem(item.id);
          if (newId) setFocusedBacklogId(newId);
        }}
        onRemove={() => onRemoveBacklogItem(item.id)}
        checkboxStyle={checkboxStyle}
        shouldFocus={focusedBacklogId === item.id}
        onFocused={() => setFocusedBacklogId(null)}
      />
    )
  ));
}
