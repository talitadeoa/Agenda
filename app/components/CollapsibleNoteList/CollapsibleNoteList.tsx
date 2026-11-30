import { useMemo, type ReactNode } from "react";
import type { NoteBlock } from "@shared/types";
import { useNotes } from "@features/notes";
import { groupNotesByParent } from "@features/notes/domain/subtasks";

export interface NoteDisclosure {
  hasChildren: boolean;
  isExpanded: boolean;
  onToggleExpanded: () => void;
}

interface CollapsibleNoteListProps {
  notes: NoteBlock[];
  renderNote: (note: NoteBlock, disclosure: NoteDisclosure) => ReactNode;
}

const noop = () => {};

export function CollapsibleNoteList({
  notes,
  renderNote,
}: CollapsibleNoteListProps) {
  const { expandedNoteIds, toggleExpanded } = useNotes();
  const { roots, childrenByParent } = useMemo(
    () => groupNotesByParent(notes),
    [notes],
  );

  return (
    <>
      {roots.map((note) => {
        const children = childrenByParent[note.id] ?? [];
        const hasChildren = children.length > 0;
        const isExpanded = expandedNoteIds.includes(note.id);

        return (
          <div key={note.id} className="subtask-group">
            {renderNote(note, {
              hasChildren,
              isExpanded,
              onToggleExpanded: () => toggleExpanded(note.id),
            })}
            {hasChildren && isExpanded && (
              <div className="subtask-children">
                {children.map((child) =>
                  renderNote(child, {
                    hasChildren: false,
                    isExpanded: false,
                    onToggleExpanded: noop,
                  }),
                )}
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}
