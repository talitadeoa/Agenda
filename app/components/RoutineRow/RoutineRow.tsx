import { useEffect, useRef, useState, type FocusEvent } from "react";
import type { Routine, RoutineSubtask } from "@shared/types";
import { generateId } from "@shared/utils/dateUtils";
import { EditableCell } from "@shared/ui";
import { describeRoutineChip, describeRoutineTimeChip } from "@features/routines/domain/routineDescription";
import {
  resolveIncomingRoutineSubtasks,
  routineSubtasksSignature,
} from "@features/routines/domain/routineSubtasks";
import { useTheme } from "@features/settings";
import { RoutineEditor } from "./RoutineEditor";

interface RoutineRowProps {
  routine: Routine;
  expanded: boolean;
  onToggleExpanded: () => void;
  onUpdate: (updates: Partial<Routine>) => void;
  onRequestDelete: () => void;
  isDraft?: boolean;
  onCommitDraft?: () => void;
  /**
   * Mostra a linha de título (chip de recorrência, chip de horário e título
   * editável). Desligado, sobra o editor + subtarefas — usado dentro do
   * diálogo do Time blocking, onde o título tem campo próprio.
   */
  showTitle?: boolean;
  /**
   * Mostra a seção de horário do editor. No diálogo do Time blocking o horário
   * vem do slot clicado, então a seção é omitida.
   */
  showSchedule?: boolean;
  /**
   * Sem debounce: cada edição de título/subtarefa vai para `onUpdate` na hora.
   * Usado dentro do diálogo do Time blocking, onde as edições ficam em um
   * rascunho local e o flush por timer poderia perder a última tecla digitada
   * antes de "Salvar".
   */
  commitImmediately?: boolean;
}

const onlyNonEmptySubtasks = (subtasks: RoutineSubtask[]) =>
  subtasks.filter((subtask) => subtask.text.trim().length > 0);

export function RoutineRow({
  routine,
  expanded,
  onToggleExpanded,
  onUpdate,
  onRequestDelete,
  isDraft = false,
  onCommitDraft,
  showTitle = true,
  showSchedule = true,
  commitImmediately = false,
}: RoutineRowProps) {
  const titleTimerRef = useRef<number | null>(null);
  const subtaskTimerRef = useRef<number | null>(null);
  const pendingTitleRef = useRef(routine.text);
  const pendingSubtasksRef = useRef<RoutineSubtask[]>(routine.subtasks ?? []);
  const onUpdateRef = useRef(onUpdate);
  const routineIdRef = useRef(routine.id);
  const lastEmittedSubtasksRef = useRef<string | null>(null);

  const [localSubtasks, setLocalSubtasks] = useState<RoutineSubtask[]>(routine.subtasks ?? []);
  const [focusedSubtaskId, setFocusedSubtaskId] = useState<string | null>(null);
  const { checkboxStyle } = useTheme();

  useEffect(() => {
    onUpdateRef.current = onUpdate;
  }, [onUpdate]);

  useEffect(() => {
    pendingTitleRef.current = routine.text;
  }, [routine.text]);

  useEffect(() => {
    if (routineIdRef.current !== routine.id) {
      routineIdRef.current = routine.id;
      lastEmittedSubtasksRef.current = null;
      const next = routine.subtasks ?? [];
      pendingSubtasksRef.current = next;
      setLocalSubtasks(next);
      return;
    }
    // Com edição local pendente (debounce), o estado local é a verdade.
    if (subtaskTimerRef.current !== null) return;
    const incoming = resolveIncomingRoutineSubtasks({
      incoming: routine.subtasks,
      local: pendingSubtasksRef.current,
      lastEmittedSignature: lastEmittedSubtasksRef.current,
    });
    if (!incoming) return;
    pendingSubtasksRef.current = incoming;
    setLocalSubtasks(incoming);
  }, [routine.id, routine.subtasks]);

  useEffect(
    () => () => {
      if (titleTimerRef.current) {
        window.clearTimeout(titleTimerRef.current);
        titleTimerRef.current = null;
        onUpdateRef.current({ text: pendingTitleRef.current });
      }
      if (subtaskTimerRef.current) {
        window.clearTimeout(subtaskTimerRef.current);
        subtaskTimerRef.current = null;
        onUpdateRef.current({ subtasks: onlyNonEmptySubtasks(pendingSubtasksRef.current) });
      }
    },
    [],
  );

  const flushTitle = () => {
    if (titleTimerRef.current) {
      window.clearTimeout(titleTimerRef.current);
      titleTimerRef.current = null;
    }
    onUpdate({ text: pendingTitleRef.current });
  };

  const handleTitleChange = (text: string) => {
    pendingTitleRef.current = text;
    if (isDraft || commitImmediately) {
      onUpdate({ text });
      return;
    }
    if (titleTimerRef.current) window.clearTimeout(titleTimerRef.current);
    titleTimerRef.current = window.setTimeout(() => {
      titleTimerRef.current = null;
      onUpdate({ text: pendingTitleRef.current });
    }, 400);
  };

  const handleTitleEnter = () => {
    if (isDraft) {
      onUpdate({ text: pendingTitleRef.current });
      onCommitDraft?.();
      return;
    }
    flushTitle();
  };

  const handleRowBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!isDraft || !onCommitDraft) return;
    const next = event.relatedTarget as Node | null;
    if (next && event.currentTarget.contains(next)) return;
    onCommitDraft();
  };

  const emitSubtasks = (next: RoutineSubtask[]) => {
    const emitted = onlyNonEmptySubtasks(next);
    lastEmittedSubtasksRef.current = routineSubtasksSignature(emitted);
    onUpdate({ subtasks: emitted });
  };

  const persistSubtasks = (next: RoutineSubtask[]) => {
    if (subtaskTimerRef.current) {
      window.clearTimeout(subtaskTimerRef.current);
      subtaskTimerRef.current = null;
    }
    pendingSubtasksRef.current = next;
    emitSubtasks(next);
  };

  const scheduleSubtasks = (next: RoutineSubtask[]) => {
    setLocalSubtasks(next);
    pendingSubtasksRef.current = next;
    if (commitImmediately) {
      persistSubtasks(next);
      return;
    }
    if (subtaskTimerRef.current) window.clearTimeout(subtaskTimerRef.current);
    subtaskTimerRef.current = window.setTimeout(() => {
      subtaskTimerRef.current = null;
      emitSubtasks(next);
    }, 500);
  };

  const addSubtask = () => {
    const created: RoutineSubtask = { id: generateId(), text: "" };
    const next = [...localSubtasks, created];
    setLocalSubtasks(next);
    pendingSubtasksRef.current = next;
    setFocusedSubtaskId(created.id);
  };

  const removeSubtask = (id: string) => {
    const next = localSubtasks.filter((subtask) => subtask.id !== id);
    persistSubtasks(next);
    setLocalSubtasks(next);
  };

  const changeSubtaskText = (id: string, text: string) => {
    scheduleSubtasks(
      localSubtasks.map((subtask) => (subtask.id === id ? { ...subtask, text } : subtask)),
    );
  };

  return (
    <div
      className={`routine-row ${expanded ? "expanded" : ""} ${isDraft ? "routine-row--draft" : ""} ${routine.paused ? "routine-row--paused" : ""}`.trim()}
      data-paused={routine.paused ? "true" : "false"}
      onBlur={handleRowBlur}
    >
      <div className="routine-row-main">
        {showTitle && (
          <button
            type="button"
            className={`routine-disclosure ${expanded ? "open" : ""}`}
            aria-expanded={expanded}
            aria-label={expanded ? "Recolher rotina" : "Expandir rotina"}
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onToggleExpanded();
            }}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <polyline points="9 6 15 12 9 18" />
            </svg>
          </button>
        )}

        {/* Um único corpo em coluna: o título fica em cima e o editor embaixo.
            Antes eram dois `.routine-row-body` irmãos dentro de uma linha flex
            sem quebra, então título e editor dividiam a largura ao meio e cada
            um ficava comprimido (no mobile, o editor vazava para fora da tela). */}
        <div className="routine-row-body">
          {showTitle && (
            <>
              <div className="routine-row-top">
                <EditableCell
                  text={routine.text}
                  onTextChange={handleTitleChange}
                  onEnter={handleTitleEnter}
                  onBackspaceEmpty={() => {
                    flushTitle();
                    onRequestDelete();
                  }}
                  shouldFocus={isDraft}
                  placeholder="Nova rotina"
                  className="routine-title flex-1 outline-none min-h-[1.5em]"
                />
                {!isDraft && expanded && (
                  <button
                    type="button"
                    className={`routine-pause-btn ${routine.paused ? "is-paused" : ""}`}
                    aria-pressed={Boolean(routine.paused)}
                    aria-label={routine.paused ? "Retomar rotina" : "Pausar rotina"}
                    title={
                      routine.paused
                        ? "Retomar rotina nas próximas ocorrências"
                        : "Pausar rotina sem excluir"
                    }
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onUpdate({ paused: !routine.paused });
                    }}
                  >
                    {routine.paused ? (
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                    ) : (
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <rect x="6" y="5" width="4" height="14" rx="1" />
                        <rect x="14" y="5" width="4" height="14" rx="1" />
                      </svg>
                    )}
                    <span>{routine.paused ? "Retomar" : "Pausar"}</span>
                  </button>
                )}
              </div>
              <div className="routine-row-chips">
                <span className="routine-cadence-chip">{describeRoutineChip(routine)}</span>
                {describeRoutineTimeChip(routine) && (
                  <span className="routine-time-chip" title="Horário do bloco da rotina no Time blocking">
                    {describeRoutineTimeChip(routine)}
                  </span>
                )}
              </div>
            </>
          )}

          {(expanded || !showTitle) && (
            <div className="routine-row-expanded">
              <RoutineEditor
                routine={routine}
                onChange={onUpdate}
                showSchedule={showSchedule}
              />

              <div className="routine-subtasks-block">
                {localSubtasks.length > 0 && (
                  <ul className="subtask-children routine-subtasks">
                    {localSubtasks.map((subtask) => (
                      <li key={subtask.id} className="routine-subtask">
                        <span
                          className={`routine-subtask-checkbox checkbox-input checkbox-${checkboxStyle}`}
                          aria-hidden
                        />
                        <EditableCell
                          text={subtask.text}
                          onTextChange={(text) => changeSubtaskText(subtask.id, text)}
                          onEnter={addSubtask}
                          onBackspaceEmpty={() => removeSubtask(subtask.id)}
                          shouldFocus={focusedSubtaskId === subtask.id}
                          onFocused={() => setFocusedSubtaskId(null)}
                          placeholder="Subtarefa"
                          className="flex-1 outline-none min-h-[1.4em]"
                        />
                        <button
                          type="button"
                          className="note-action-btn routine-subtask-remove"
                          title="Remover subtarefa"
                          aria-label="Remover subtarefa"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => removeSubtask(subtask.id)}
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                            <line x1="18" y1="6" x2="6" y2="18" />
                            <line x1="6" y1="6" x2="18" y2="18" />
                          </svg>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {localSubtasks.length === 0 && (
                  <button type="button" className="routine-subtask-add-btn" onClick={addSubtask}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                      <line x1="8" y1="6" x2="21" y2="6" />
                      <line x1="8" y1="12" x2="21" y2="12" />
                      <line x1="8" y1="18" x2="21" y2="18" />
                      <line x1="3" y1="6" x2="3.01" y2="6" />
                      <line x1="3" y1="12" x2="3.01" y2="12" />
                      <line x1="3" y1="18" x2="3.01" y2="18" />
                    </svg>
                    Adicionar subtarefa
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {showTitle && (
          <div className="note-actions routine-row-actions">
            <button
              type="button"
              className="note-action-btn routine-row-delete"
              title="Excluir rotina"
              aria-label="Excluir rotina"
              onMouseDown={(e) => e.preventDefault()}
              onClick={onRequestDelete}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="3 6 5 6 21 6" />
                <path d="M8 6V4h8v2" />
                <path d="M19 6l-1 14H6L5 6" />
              </svg>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
