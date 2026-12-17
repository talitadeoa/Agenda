import { useEffect, useMemo, useState } from "react";
import type { MoonPhase, NoteBlock, Routine, RoutineSubtask } from "@shared/types";
import { EditableCell, UIDialog, UIDialogHeader, UIInput } from "@shared/ui";
import { generateId, parseDateFromURL } from "@shared/utils/dateUtils";
import { describeRoutineChip, describeRoutineTimeChip } from "@features/routines/domain/routineDescription";
import { routineScheduleOnDate } from "@features/routines/domain/routineSchedule";
import { useProjects } from "@features/projects";
import { RoutineRow } from "~/components/RoutineRow";
import { TimeBlockingTimePicker } from "./TimeBlockingTimePicker";
import {
  DEFAULT_BLOCK_MINUTES,
  MIN_BLOCK_MINUTES,
  formatMinutesToTime,
  isRoutinePreviewId,
  parseTimeToMinutes,
  resolveNoteTimes,
} from "@shared/utils/timeBlocking";

export interface TimeBlockingTaskDraft {
  date: string;
  startTime: string;
  endTime: string;
  text: string;
  completed: boolean;
  /** Projeto opcional da tarefa ("" = sem projeto). */
  projectId: string;
  /**
   * Presente só ao criar rotina: recorrência completa (mesmo contrato do menu
   * de rotinas), com o horário do slot já aplicado.
   */
  routine?: {
    type: Routine["type"];
    days?: number[];
    weekInterval?: number;
    monthDays?: number[];
    lastDayOfMonth?: boolean;
    moonPhase?: MoonPhase;
    subtasks?: RoutineSubtask[];
    projectId?: string;
  };
}

/** O que o bloco novo representa: tarefa do dia ou rotina recorrente. */
export type TimeBlockingCreateMode = "task" | "routine";

/** Subtarefa do dia (nota filha) enquanto o diálogo está aberto. */
interface SubtaskDraft {
  id: string;
  text: string;
  completed: boolean;
  initialText: string;
  initialCompleted: boolean;
  removed: boolean;
}

interface TimeBlockingTaskDialogProps {
  isOpen: boolean;
  mode: "create" | "edit";
  /** Dia sugerido (criação) ou dia atual da nota (edição). */
  date: string;
  note?: NoteBlock | null;
  /**
   * Rotina dona do bloco (prévia `routine-preview:<id>` ou ocorrência do dia).
   * Presente, o diálogo edita a rotina: mostra o menu de rotinas completo
   * (recorrência, dias, horários, subtarefas), igual ao menu de rotinas.
   */
  routine?: Routine | null;
  /** Notas do dia do bloco: de onde saem as subtarefas de uma tarefa. */
  dayNotes?: NoteBlock[];
  defaultStartTime?: string;
  defaultEndTime?: string;
  /**
   * Criação: "task" cria uma tarefa no dia; "routine" cria uma rotina que
   * repete no dia da semana do slot (o draft leva `routine` com a recorrência).
   */
  createMode?: TimeBlockingCreateMode;
  /** Habilita a escolha tarefa/rotina na criação (quando a tela sabe criar rotina). */
  canCreateRoutine?: boolean;
  onClose: () => void;
  onCreate?: (draft: TimeBlockingTaskDraft) => void;
  onCreateRoutine?: (draft: TimeBlockingTaskDraft) => void;
  onSave?: (draft: TimeBlockingTaskDraft) => void;
  onDelete?: () => void;
  /** Salva a rotina do bloco (o menu completo edita o template). */
  onSaveRoutine?: (routineId: string, updates: Partial<Routine>) => void;
  /** Exclui a rotina do bloco e as ocorrências dela. */
  onDeleteRoutine?: (routineId: string) => void;
  /** Atualiza uma subtarefa (nota filha) do bloco. */
  onUpdateNote?: (dateStr: string, noteId: string, updates: Partial<NoteBlock>) => void;
  /** Remove uma subtarefa (nota filha) do bloco. */
  onRemoveNote?: (dateStr: string, noteId: string) => void;
  /** Cria uma subtarefa nova (nota filha) do bloco. */
  onCreateSubtask?: (dateStr: string, parentId: string, text: string) => void;
}

/** "24:00" vira "00:00" no input nativo; o resolvedor trata como fim do dia. */
function toTimeInputValue(value: string | undefined): string {
  if (!value) return "";
  return value === "24:00" ? "00:00" : value;
}

function resolveInitialRange(
  note: NoteBlock | null | undefined,
  routine: Routine | null | undefined,
  date: string,
  defaultStartTime?: string,
  defaultEndTime?: string,
): { startTime: string; endTime: string } {
  // Rotina: o horário é o do template (inclusive por dia da semana); a nota do
  // dia pode estar desatualizada em relação ao menu de rotinas.
  if (routine) {
    const schedule = routineScheduleOnDate(routine, date);
    if (schedule) {
      return { startTime: schedule.startTime, endTime: schedule.endTime };
    }
  }

  const noteTimes = note ? resolveNoteTimes(note) : null;
  if (noteTimes) {
    return { startTime: noteTimes.startTime, endTime: noteTimes.endTime };
  }

  const start = defaultStartTime ?? "09:00";
  const startMin = parseTimeToMinutes(start) ?? 9 * 60;
  const end =
    defaultEndTime ?? formatMinutesToTime(startMin + DEFAULT_BLOCK_MINUTES);
  return { startTime: start, endTime: end };
}

/** Rascunho da rotina a partir do template: o editor parte do estado salvo. */
function routineDraftFrom(routine: Routine): Partial<Routine> {
  return {
    type: routine.type === "daily" ? "weekly" : routine.type,
    days: routine.days ? [...routine.days] : undefined,
    weekInterval: routine.weekInterval ?? 1,
    monthDays: routine.monthDays ? [...routine.monthDays] : undefined,
    lastDayOfMonth: routine.lastDayOfMonth,
    moonPhase: routine.moonPhase,
    startTime: routine.startTime,
    endTime: routine.endTime,
    weekdayTimes: routine.weekdayTimes,
    projectId: routine.projectId,
  };
}

export function TimeBlockingTaskDialog({
  isOpen,
  mode,
  date,
  note = null,
  routine = null,
  dayNotes = [],
  defaultStartTime,
  defaultEndTime,
  createMode = "task",
  canCreateRoutine = false,
  onClose,
  onCreate,
  onCreateRoutine,
  onSave,
  onDelete,
  onSaveRoutine,
  onDeleteRoutine,
  onUpdateNote,
  onRemoveNote,
  onCreateSubtask,
}: TimeBlockingTaskDialogProps) {
  const isEditingRoutine = mode === "edit" && routine !== null;
  const { projects } = useProjects();

  const initialRange = useMemo(
    () => resolveInitialRange(note, routine, date, defaultStartTime, defaultEndTime),
    [note, routine, date, defaultStartTime, defaultEndTime],
  );

  const [text, setText] = useState("");
  const [dateValue, setDateValue] = useState(date);
  const [startTime, setStartTime] = useState(initialRange.startTime);
  const [endTime, setEndTime] = useState(toTimeInputValue(initialRange.endTime));
  const [completed, setCompleted] = useState(false);
  const [projectId, setProjectId] = useState("");
  const [kind, setKind] = useState<TimeBlockingCreateMode>(createMode);
  const [routineState, setRoutineState] = useState<Partial<Routine>>({});
  const [routineSubtasks, setRoutineSubtasks] = useState<RoutineSubtask[]>([]);
  const [subtasks, setSubtasks] = useState<SubtaskDraft[]>([]);
  const [focusedSubtaskId, setFocusedSubtaskId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isCreatingRoutine =
    mode === "create" && canCreateRoutine && kind === "routine";

  const projectOptions = useMemo(() => {
    const active = projects.filter((project) => !project.archived);
    const current = projectId
      ? projects.find((project) => project.id === projectId && project.archived)
      : undefined;
    return current ? [...active, current] : active;
  }, [projects, projectId]);

  const showCompletedRow =
    mode === "edit" &&
    (isEditingRoutine
      ? Boolean(note?.isCheckbox) && !isRoutinePreviewId(note?.id ?? "")
      : !isCreatingRoutine);

  // Rotina do editor (criação e edição): recorrência + horário + subtarefas.
  const routineDraft = useMemo<Routine>(
    () => ({
      id: routine?.id ?? "draft",
      type: "weekly",
      ...routineState,
      text,
      startTime: isEditingRoutine
        ? routineState.startTime
        : toTimeInputValue(startTime) || undefined,
      endTime: isEditingRoutine
        ? routineState.endTime
        : toTimeInputValue(endTime) || undefined,
      subtasks: routineSubtasks,
    }),
    [
      routine?.id,
      routineState,
      text,
      isEditingRoutine,
      startTime,
      endTime,
      routineSubtasks,
    ],
  );

  useEffect(() => {
    if (!isOpen) return;
    // Rotina: o título é o do template (a ocorrência do dia pode ser antiga).
    setText(routine?.text ?? note?.text ?? "");
    setDateValue(date);
    setStartTime(toTimeInputValue(initialRange.startTime));
    setEndTime(toTimeInputValue(initialRange.endTime));
    setCompleted(note?.completed ?? false);
    setProjectId(note?.projectId ?? routine?.projectId ?? "");
    setKind(createMode);
    // Rotina existente: o editor parte do template salvo. Criação: já nasce no
    // dia da semana do slot, para o editor completo (dias, intervalo,
    // subtarefas) partir daí e poder ser ajustado à vontade.
    setRoutineState(
      routine
        ? routineDraftFrom(routine)
        : {
            type: "weekly",
            days: [parseDateFromURL(date).getDay()],
            weekInterval: 1,
          },
    );
    setRoutineSubtasks(routine?.subtasks ? routine.subtasks.map((item) => ({ ...item })) : []);
    setSubtasks(
      mode === "edit" && note && !routine
        ? dayNotes
            .filter((item) => item.parentId === note.id)
            .map((item) => ({
              id: item.id,
              text: item.text,
              completed: item.completed,
              initialText: item.text,
              initialCompleted: item.completed,
              removed: false,
            }))
        : [],
    );
    setFocusedSubtaskId(null);
    setConfirmDelete(false);
    setError(null);
    // O reset só deve acontecer quando o diálogo abre com outro alvo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isOpen,
    note?.id,
    routine?.id,
    date,
    createMode,
    initialRange.startTime,
    initialRange.endTime,
  ]);

  if (!isOpen) return null;

  const routineHint =
    "A rotina vale para as próximas ocorrências: o que for mudado aqui é o mesmo que o menu de rotinas mostra.";

  /**
   * Ao salvar, as subtarefas do dia seguem a mesma regra da lista: editar,
   * concluir, remover — e a subtarefa criada aqui nasce como nota filha.
   */
  const persistSubtasks = (dateStr: string, parentId: string) => {
    for (const subtask of subtasks) {
      const isPersisted = Boolean(subtask.initialText) || subtask.initialCompleted;
      if (subtask.removed) {
        if (isPersisted) onRemoveNote?.(dateStr, subtask.id);
        continue;
      }
      if (!isPersisted) {
        const text = subtask.text.trim();
        if (text) onCreateSubtask?.(dateStr, parentId, text);
        continue;
      }
      if (subtask.text !== subtask.initialText) {
        onUpdateNote?.(dateStr, subtask.id, { text: subtask.text });
      }
      if (subtask.completed !== subtask.initialCompleted) {
        onUpdateNote?.(dateStr, subtask.id, { completed: subtask.completed });
      }
    }
  };

  const saveRoutine = () => {
    if (!routine) return;
    const nextText = text.trim() || routine.text;
    const routineStart = routineDraft.startTime ?? initialRange.startTime;
    const routineEnd = routineDraft.endTime ?? toTimeInputValue(initialRange.endTime);

    // Rotina prévia é um bloco sintético (`routine-preview:<id>`): não existe
    // nota no dia, então só o check de uma ocorrência real pode ser do dia.
    const canToggleDay =
      Boolean(note?.routineId) &&
      Boolean(note?.isCheckbox) &&
      !isRoutinePreviewId(note?.id ?? "");

    if (onSaveRoutine) {
      onSaveRoutine(routine.id, {
        text: nextText,
        type: routineDraft.type ?? "weekly",
        days: routineDraft.days,
        weekInterval: routineDraft.weekInterval,
        monthDays: routineDraft.monthDays,
        lastDayOfMonth: routineDraft.lastDayOfMonth,
        moonPhase: routineDraft.moonPhase,
        weekdayTimes: routineDraft.weekdayTimes,
        startTime: routineDraft.startTime,
        endTime: routineDraft.endTime,
        projectId: routineState.projectId,
        subtasks: routineSubtasks
          .filter((item) => item.text.trim())
          .map((item) => ({ id: item.id, text: item.text.trim() })),
      });
    } else {
      // Tela sem o salvamento completo da rotina: mantém o caminho antigo
      // (horário e título do bloco).
      onSave?.({
        date,
        startTime: routineStart,
        endTime: routineEnd,
        text: nextText,
        completed,
        projectId: projectId,
      });
    }

    if (canToggleDay && note && completed !== note.completed) {
      onUpdateNote?.(date, note.id, { completed });
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = text.trim();

    if (isEditingRoutine) {
      saveRoutine();
      onClose();
      return;
    }

    const startMin = parseTimeToMinutes(startTime);
    const endMin = parseTimeToMinutes(endTime);

    if (startMin === null) {
      setError("Informe um horário de início válido.");
      return;
    }
    if (endMin === null) {
      setError("Informe um horário de término válido.");
      return;
    }
    if (endMin === startMin) {
      setError("O término precisa ser diferente do início.");
      return;
    }
    if (endMin > startMin && endMin - startMin < MIN_BLOCK_MINUTES) {
      setError("O bloco precisa ter pelo menos 15 minutos.");
      return;
    }

    const draft: TimeBlockingTaskDraft = {
      date: dateValue || date,
      startTime: formatMinutesToTime(startMin),
      endTime: formatMinutesToTime(endMin),
      text: trimmed,
      completed,
      projectId,
    };

    if (isCreatingRoutine) {
      onCreateRoutine?.({
        ...draft,
        routine: {
          type: routineState.type ?? "weekly",
          ...(routineState.days
            ? { days: [...routineState.days].sort((a, b) => a - b) }
            : {}),
          ...(routineState.weekInterval
            ? { weekInterval: routineState.weekInterval }
            : {}),
          ...(routineState.monthDays ? { monthDays: routineState.monthDays } : {}),
          ...(routineState.lastDayOfMonth ? { lastDayOfMonth: true } : {}),
          ...(routineState.moonPhase ? { moonPhase: routineState.moonPhase } : {}),
          ...(routineSubtasks.length > 0
            ? { subtasks: routineSubtasks.filter((item) => item.text.trim()) }
            : {}),
          ...(routineState.projectId ? { projectId: routineState.projectId } : {}),
        },
      });
    } else if (mode === "create") {
      onCreate?.(draft);
    } else {
      onSave?.(draft);
      // Subtarefas do dia seguem o dia do bloco (mover o bloco não move as
      // notas filhas, que continuam na data original).
      if (note && subtasks.length > 0) {
        persistSubtasks(date, note.id);
      }
    }
    onClose();
  };

  const handleDelete = () => {
    const needsConfirm = isEditingRoutine && Boolean(onDeleteRoutine);
    if (needsConfirm && !confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    if (needsConfirm && routine) {
      onDeleteRoutine?.(routine.id);
      onClose();
      return;
    }
    onDelete?.();
    onClose();
  };

  const showDelete = isEditingRoutine ? Boolean(onDeleteRoutine) : Boolean(onDelete);

  const title = isEditingRoutine
    ? "Editar rotina"
    : mode === "edit"
      ? "Editar bloco"
      : isCreatingRoutine
        ? "Nova rotina"
        : "Novo bloco de tempo";

  const submitLabel = isEditingRoutine
    ? "Salvar rotina"
    : mode === "edit"
      ? "Salvar"
      : isCreatingRoutine
        ? "Criar rotina"
        : "Criar bloco";

  const emptySubtask = (): SubtaskDraft => ({
    id: generateId(),
    text: "",
    completed: false,
    initialText: "",
    initialCompleted: false,
    removed: false,
  });

  const addSubtaskDraft = () => {
    const created = emptySubtask();
    setSubtasks((previous) => [...previous, created]);
    setFocusedSubtaskId(created.id);
  };

  const visibleSubtasks = subtasks.filter((item) => !item.removed);

  return (
    <UIDialog
      isOpen={isOpen}
      onClose={onClose}
      contentClassName="time-blocking-dialog"
    >
      <UIDialogHeader title={title} onClose={onClose} />
      {/* Corpo próprio (sem o padding padrão do UIDialogBody): aqui a única
          área de rolagem é esta, e o padding do diálogo já vem do CSS. */}
      <div className="time-blocking-dialog-body">
        <form className="time-blocking-form" onSubmit={handleSubmit}>
          {isEditingRoutine && routine && (
            <div className="time-blocking-chips">
              <span className="routine-cadence-chip">{describeRoutineChip(routine)}</span>
              {describeRoutineTimeChip(routine) && (
                <span className="routine-time-chip">{describeRoutineTimeChip(routine)}</span>
              )}
            </div>
          )}

          {mode === "create" && canCreateRoutine && (
            <div className="time-blocking-kind" role="group" aria-label="O que criar">
              <button
                type="button"
                className={`time-blocking-kind-btn ${kind === "task" ? "is-active" : ""}`}
                aria-pressed={kind === "task"}
                onClick={() => setKind("task")}
              >
                Tarefa do dia
              </button>
              <button
                type="button"
                className={`time-blocking-kind-btn ${kind === "routine" ? "is-active" : ""}`}
                aria-pressed={kind === "routine"}
                onClick={() => setKind("routine")}
              >
                Rotina
              </button>
            </div>
          )}

          <label className="time-blocking-field">
            <span className="time-blocking-field-label">
              {isEditingRoutine
                ? "Rotina"
                : isCreatingRoutine
                  ? "Rotina"
                  : "Tarefa"}
            </span>
            <UIInput
              value={text}
              placeholder={
                isEditingRoutine || isCreatingRoutine
                  ? "O que se repete?"
                  : "O que você vai fazer?"
              }
              onChange={(event) => setText(event.target.value)}
              autoFocus
            />
          </label>

          {/* Rotina: o horário é o do menu de rotinas (inclusive por dia da
              semana), no editor abaixo. Tarefa: campos do bloco do dia. */}
          {!isEditingRoutine && (
            <div className="time-blocking-form-row">
              {!isCreatingRoutine && (
                <label className="time-blocking-field">
                  <span className="time-blocking-field-label">Dia</span>
                  <UIInput
                    type="date"
                    className="time-blocking-date-input"
                    value={dateValue}
                    onChange={(event) => setDateValue(event.target.value)}
                  />
                </label>
              )}
              <TimeBlockingTimePicker
                label="Início"
                value={startTime}
                onChange={setStartTime}
              />
              <TimeBlockingTimePicker
                label="Término"
                value={endTime}
                onChange={setEndTime}
              />
            </div>
          )}

          {!isEditingRoutine && !isCreatingRoutine && (
            <label className="time-blocking-field">
              <span className="time-blocking-field-label">Projeto (opcional)</span>
              <select
                className="input"
                aria-label="Projeto da tarefa"
                value={projectId}
                onChange={(event) => setProjectId(event.target.value)}
              >
                <option value="">Sem projeto</option>
                {projectOptions.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          {!isEditingRoutine && !isCreatingRoutine && (
            <p className="time-blocking-form-hint">
              Use 00:00 no término para indicar o fim do dia. Intervalos de 15
              minutos.
            </p>
          )}

          {(isEditingRoutine || isCreatingRoutine) && (
            <div className="time-blocking-routine-editor">
              {/* O mesmo editor do menu de rotinas (recorrência, dias, intervalo,
                  horário, subtarefas), sem a linha de título: o campo acima é o
                  título. Na edição o horário também vem daqui. */}
              <RoutineRow
                routine={routineDraft}
                expanded
                commitImmediately
                showTitle={false}
                showSchedule={isEditingRoutine}
                onToggleExpanded={() => undefined}
                onUpdate={(updates) => {
                  if (updates.text !== undefined) setText(updates.text);
                  if (updates.subtasks !== undefined) {
                    setRoutineSubtasks(updates.subtasks);
                  }
                  setRoutineState((previous) => {
                    const next = { ...previous, ...updates };
                    delete next.text;
                    delete next.subtasks;
                    delete next.id;
                    delete next.startDate;
                    delete next.order;
                    if (!isEditingRoutine) {
                      // Criação: o horário vem do slot clicado.
                      delete next.startTime;
                      delete next.endTime;
                      delete next.weekdayTimes;
                    }
                    return next;
                  });
                }}
                onRequestDelete={() => undefined}
              />
            </div>
          )}

          {!isEditingRoutine && mode === "edit" && !isCreatingRoutine && (
            <div className="time-blocking-subtasks">
              <div className="time-blocking-subtasks-header">
                <span className="time-blocking-field-label">Subtarefas</span>
                {visibleSubtasks.length === 0 && (
                  <button
                    type="button"
                    className="time-blocking-subtask-add"
                    onClick={addSubtaskDraft}
                  >
                    + Adicionar
                  </button>
                )}
              </div>

              {visibleSubtasks.length === 0 ? (
                <p className="time-blocking-subtasks-empty">
                  Nenhuma subtarefa neste bloco.
                </p>
              ) : (
                <ul className="time-blocking-subtask-list">
                  {visibleSubtasks.map((subtask) => (
                    <li key={subtask.id} className="time-blocking-subtask-row">
                      <input
                        type="checkbox"
                        className="checkbox-input checkbox-minimal"
                        checked={subtask.completed}
                        aria-label={`Concluir ${subtask.text || "subtarefa"}`}
                        onChange={(event) =>
                          setSubtasks((previous) =>
                            previous.map((item) =>
                              item.id === subtask.id
                                ? { ...item, completed: event.target.checked }
                                : item,
                            ),
                          )
                        }
                      />
                      <EditableCell
                        text={subtask.text}
                        onTextChange={(next) =>
                          setSubtasks((previous) =>
                            previous.map((item) =>
                              item.id === subtask.id ? { ...item, text: next } : item,
                            ),
                          )
                        }
                        onEnter={addSubtaskDraft}
                        shouldFocus={focusedSubtaskId === subtask.id}
                        onFocused={() => setFocusedSubtaskId(null)}
                        onBackspaceEmpty={() =>
                          setSubtasks((previous) =>
                            previous.filter((item) => item.id !== subtask.id),
                          )
                        }
                        placeholder="Subtarefa"
                        className="time-blocking-subtask-text"
                      />
                      <button
                        type="button"
                        className="note-action-btn time-blocking-subtask-remove"
                        title="Remover subtarefa"
                        aria-label="Remover subtarefa"
                        onClick={() =>
                          setSubtasks((previous) =>
                            previous.map((item) =>
                              item.id === subtask.id ? { ...item, removed: true } : item,
                            ),
                          )
                        }
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                          <line x1="18" y1="6" x2="6" y2="18" />
                          <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                      </button>
                    </li>
                  ))}
                  <li className="time-blocking-subtask-row">
                    <button
                      type="button"
                      className="time-blocking-subtask-add"
                      onClick={addSubtaskDraft}
                    >
                      + Adicionar subtarefa
                    </button>
                  </li>
                </ul>
              )}
              <p className="time-blocking-form-hint">
                Subtarefas do bloco são as mesmas da tarefa na lista do dia.
              </p>
            </div>
          )}

          {isEditingRoutine ? (
            <p className="time-blocking-form-hint">{routineHint}</p>
          ) : isCreatingRoutine ? (
            <p className="time-blocking-form-hint">
              O horário vem do slot clicado (ajuste acima) e a rotina vale a partir
              de hoje, no dia de hoje da semana escolhida.
            </p>
          ) : null}

          {showCompletedRow && (
            <label className="time-blocking-check-row">
              <input
                type="checkbox"
                className="checkbox-input checkbox-minimal"
                checked={completed}
                onChange={(event) => setCompleted(event.target.checked)}
              />
              <span>{isEditingRoutine ? "Concluída neste dia" : "Tarefa concluída"}</span>
            </label>
          )}

          {error && <p className="time-blocking-form-error">{error}</p>}

          <div className="time-blocking-form-actions">
            {showDelete && (
              <button
                type="button"
                className={`btn time-blocking-delete-btn ${confirmDelete ? "is-confirming" : ""}`}
                onClick={handleDelete}
              >
                {confirmDelete
                  ? "Confirmar exclusão"
                  : isEditingRoutine
                    ? "Excluir rotina"
                    : "Excluir"}
              </button>
            )}
            <span className="time-blocking-form-spacer" />
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary">
              {submitLabel}
            </button>
          </div>
        </form>
      </div>
    </UIDialog>
  );
}
