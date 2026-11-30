import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import type { NoteBlock, Routine } from "@shared/types";
import { resolveTimeBlockGesture } from "@features/interaction";
import { useRoutines } from "@features/routines";
import { routineScheduleOnDate } from "@features/routines/domain/routineSchedule";
import { formatDateForURL, formatWeekRangeLabel, parseDateFromURL } from "@shared/utils/dateUtils";
import { MONTH_LABELS_FULL, WEEKDAY_LABELS_SHORT } from "@shared/constants";
import { removeTags } from "@shared/utils/tags";
import {
  DEFAULT_BLOCK_MINUTES,
  MINUTES_PER_DAY,
  MIN_BLOCK_MINUTES,
  TIME_SNAP_MINUTES,
  buildMoveUpdate,
  buildResizeUpdate,
  buildWeekTimeBlocks,
  clampBlockEnd,
  clampBlockStart,
  collectWeekCategories,
  deltaYToMinutes,
  formatMinutesToTime,
  isRoutinePreviewId,
  minutesToPixels,
  parseTimeToMinutes,
  pixelsToMinutes,
  resolveHourMarks,
  resolveNoteTimes,
  resolveSlotRangeFromOffset,
  resolveTimeBlockDensity,
  resolveTimeWindow,
  snapMinutes,
  suggestStartMinutes,
  type DayTimeBlock,
} from "@shared/utils/timeBlocking";
import {
  TimeBlockingTaskDialog,
  type TimeBlockingCreateMode,
  type TimeBlockingTaskDraft,
} from "./TimeBlockingTaskDialog";

/** Altura de uma hora na grade; espelhada em `--tb-hour-height` (CSS). */
const HOUR_HEIGHT = 64;

/**
 * No formato de dia (mobile) a hora é mais baixa: o dia ocupa a largura toda,
 * então a grade fica longa e a rolagem precisa ser curta. Espelhado em
 * `--tb-hour-height` no `.time-blocking--day`.
 */
const DAY_HOUR_HEIGHT = 52;

/**
 * Densidade de colunas por modo:
 * - `week`: as sete colunas da semana (desktop);
 * - `day`: uma coluna por dia, empilhadas (mobile).
 */
export type TimeBlockingVariant = "week" | "day";

type DragKind = "move" | "resize";

interface DragState {
  kind: DragKind;
  noteId: string;
  /** Rotina dona do bloco (prévia ou ocorrência): o horário fica na rotina. */
  routineId?: string;
  fromDate: string;
  originStartMin: number;
  originEndMin: number;
  durationMin: number;
  pointerId: number;
  startX: number;
  startY: number;
  active: boolean;
  targetDate: string;
  startMin: number;
  endMin: number;
}

interface ScheduleTarget {
  date: string;
  startTime: string;
  endTime: string;
}

interface TimeBlockingViewProps {
  /**
   * `week` (padrão): grade com as sete colunas da semana, como no desktop.
   * `day`: uma coluna por dia, empilhadas — formato da semana mobile, em que
   * cada dia ocupa a largura toda e a grade rola na vertical.
   */
  variant?: TimeBlockingVariant;
  /**
   * Mostra a barra da grade (navegação da semana, troca de visualização e
   * "Novo bloco"). No mobile a folha da semana já tem cabeçalho próprio; a
   * navegação continua disponível nele.
   */
  showToolbar?: boolean;
  weekDates: string[];
  selectedDateStr: string;
  notesByDate: Record<string, NoteBlock[]>;
  /**
   * Notas completas dos dias (incluindo subtarefas) para o diálogo do bloco.
   * A grade ignora subtarefas, mas o diálogo precisa delas; ausente, usa
   * `notesByDate`.
   */
  dayNotesByDate?: Record<string, NoteBlock[]>;
  loading?: boolean;
  onSelectDate: (date: Date) => void;
  onNavigateWeek: (direction: -1 | 1) => void;
  onGoToToday: () => void;
  /** Volta para a visualização semanal atual (lista). */
  onSwitchToList?: () => void;
  /**
   * Navega um dia para frente/trás dentro da semana (deslize horizontal no
   * formato de dia mobile). Mantém a folha aberta, ao contrário de
   * `onSelectDate`/`onNavigateWeek`, que levam a outra tela.
   */
  onNavigateDays?: (direction: -1 | 1) => void;
  onUpdateNote: (
    dateStr: string,
    noteId: string,
    updates: Partial<NoteBlock>,
  ) => void;
  onMoveNote: (fromDate: string, noteId: string, target: ScheduleTarget) => void;
  onAddNote: (
    dateStr: string,
    initial: { text: string; startTime: string; endTime: string },
  ) => void;
  onRemoveNote: (dateStr: string, noteId: string) => void;
  /**
   * Cria uma subtarefa (nota filha) de um bloco pela edição do bloco. Sem esta
   * prop o diálogo só mostra as subtarefas que já existem.
   */
  onCreateSubtask?: (dateStr: string, parentId: string, text: string) => void;
  /**
   * Agenda um bloco de prévia de rotina (`routine-preview:<routineId>`): o
   * horário é aplicado ao bloco da rotina (vale para as próximas ocorrências).
   * `date` identifica o dia do bloco: rotina com horários por dia grava só
   * naquele dia da semana.
   */
  onScheduleRoutine?: (
    routineId: string,
    schedule: { startTime?: string; endTime?: string; date?: string },
  ) => void;
  /** Editar o título pelo bloco da rotina atualiza o texto da rotina. */
  onUpdateRoutineText?: (routineId: string, text: string) => void;
  /**
   * Salva a rotina a partir do menu completo do diálogo do bloco (recorrência,
   * horários, subtarefas). Sem esta prop o diálogo ainda usa
   * `onScheduleRoutine`/`onUpdateRoutineText` para horário e título.
   */
  onUpdateRoutine?: (routineId: string, updates: Partial<Routine>) => void;
  /** Exclui a rotina do bloco (e as ocorrências dela). */
  onRemoveRoutine?: (routineId: string) => void;
  /**
   * Cria uma rotina a partir de um espaço vazio da grade (o horário e o dia da
   * semana do slot já vêm preenchidos). Sem esta prop o diálogo só cria tarefa.
   */
  onAddRoutine?: (text: string, initial: Partial<Routine>) => void;
}

interface DialogState {
  mode: "create" | "edit";
  date: string;
  noteId?: string;
  startTime?: string;
  endTime?: string;
  /** Criação: tarefa do dia ou rotina recorrente. */
  createMode?: TimeBlockingCreateMode;
}

interface SlotDraft {
  date: string;
  startMin: number;
  endMin: number;
  /** `pointer`: arrastou para marcar o intervalo; `click`: clique simples. */
  kind: "click" | "pointer";
}

function formatWeekRange(dates: string[]): string {
  return formatWeekRangeLabel(dates);
}

/** Posição/altura do cartão na coluna (proporcional à duração). */
function blockStyle(
  block: DayTimeBlock,
  windowStartMin: number,
  hourHeight: number,
) {
  const top = minutesToPixels(block.startMin - windowStartMin, hourHeight);
  const height = Math.max(22, minutesToPixels(block.durationMin, hourHeight) - 3);
  const width = 100 / block.laneCount;
  const left = width * block.lane;

  return {
    top: `${top}px`,
    height: `${height}px`,
    left: `calc(${left}% + 2px)`,
    width: `calc(${width}% - 4px)`,
  };
}

export function TimeBlockingView({
  variant = "week",
  showToolbar = true,
  weekDates,
  selectedDateStr,
  notesByDate,
  dayNotesByDate,
  loading = false,
  onSelectDate,
  onNavigateWeek,
  onGoToToday,
  onSwitchToList,
  onNavigateDays,
  onUpdateNote,
  onMoveNote,
  onAddNote,
  onRemoveNote,
  onCreateSubtask,
  onScheduleRoutine,
  onUpdateRoutineText,
  onUpdateRoutine,
  onRemoveRoutine,
  onAddRoutine,
}: TimeBlockingViewProps) {
  const [drag, setDrag] = useState<DragState | null>(null);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [slotDraft, setSlotDraft] = useState<SlotDraft | null>(null);
  const slotRef = useRef<SlotDraft | null>(null);
  const slotPointerRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startMin: number;
  } | null>(null);
  /**
   * Deslize horizontal confirmado no formato de dia. Fica marcado até o
   * `pointerup`, para o gesto não terminar abrindo o diálogo de criação.
   */
  const swipeRef = useRef<{ pointerId: number } | null>(null);
  const [nowMinutes, setNowMinutes] = useState(() => {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  });
  const columnsRef = useRef<Array<HTMLDivElement | null>>([]);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const suppressClickRef = useRef(false);

  const isDayVariant = variant === "day";
  const hourHeight = isDayVariant ? DAY_HOUR_HEIGHT : HOUR_HEIGHT;

  const { routines } = useRoutines();
  const routinesById = useMemo(
    () => new Map(routines.map((routine) => [routine.id, routine] as const)),
    [routines],
  );

  const blocksByDate = useMemo(() => buildWeekTimeBlocks(notesByDate), [notesByDate]);

  /**
   * Quantas subtarefas cada bloco tem. A grade não desenha subtarefas, mas o
   * cartão avisa que elas existem (e o clique no bloco as mostra no diálogo).
   */
  const subtaskCountByParent = useMemo(() => {
    const counts = new Map<string, number>();
    for (const notes of Object.values(dayNotesByDate ?? notesByDate)) {
      for (const note of notes ?? []) {
        if (!note.parentId) continue;
        counts.set(note.parentId, (counts.get(note.parentId) ?? 0) + 1);
      }
    }
    return counts;
  }, [dayNotesByDate, notesByDate]);
  const allBlocks = useMemo(() => Object.values(blocksByDate).flat(), [blocksByDate]);
  const timeWindow = useMemo(() => resolveTimeWindow(allBlocks), [allBlocks]);
  const hourMarks = useMemo(() => resolveHourMarks(timeWindow), [timeWindow]);
  const categories = useMemo(() => collectWeekCategories(notesByDate), [notesByDate]);

  const windowStartMinutes = timeWindow.startMin;
  const windowHeight = minutesToPixels(timeWindow.endMin - timeWindow.startMin, hourHeight);
  const todayStr = formatDateForURL(new Date());
  const weekLabel = useMemo(() => formatWeekRange(weekDates), [weekDates]);


  useEffect(() => {
    const interval = window.setInterval(() => {
      const now = new Date();
      setNowMinutes(now.getHours() * 60 + now.getMinutes());
    }, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    dragRef.current = drag;
  }, [drag]);

  const commitDrag = useCallback(
    (state: DragState) => {
      const dateChanged = state.targetDate !== state.fromDate;
      const timeChanged =
        state.startMin !== state.originStartMin || state.endMin !== state.originEndMin;
      if (!dateChanged && !timeChanged) return;

      // Bloco de rotina (prévia ou ocorrência do dia): não há nota para mover
      // entre dias. O horário vai para o template da rotina e permanece nas
      // próximas ocorrências.
      if (state.routineId) {
        const update =
          state.kind === "resize"
            ? buildResizeUpdate(state.originStartMin, state.endMin)
            : buildMoveUpdate(state.startMin, state.durationMin);
        // O dia do bloco decide onde o horário fica quando a rotina tem
        // horários por dia (mover na horizontal troca o dia do ajuste).
        onScheduleRoutine?.(state.routineId, {
          ...update,
          date: state.targetDate,
        });
        return;
      }

      if (state.kind === "resize") {
        const update = buildResizeUpdate(state.originStartMin, state.endMin);
        if (dateChanged) {
          onMoveNote(state.fromDate, state.noteId, {
            date: state.targetDate,
            ...update,
          });
          return;
        }
        onUpdateNote(state.fromDate, state.noteId, update);
        return;
      }

      const update = buildMoveUpdate(state.startMin, state.durationMin);
      if (!dateChanged) {
        onUpdateNote(state.fromDate, state.noteId, update);
        return;
      }
      onMoveNote(state.fromDate, state.noteId, {
        date: state.targetDate,
        ...update,
      });
    },
    [onMoveNote, onUpdateNote, onScheduleRoutine],
  );

  /**
   * Coluna sob o ponteiro. Os dois formatos compartilham a mesma regra porque
   * as colunas empilhadas (dia) também registram `data-date` — arrastar na
   * vertical dentro da grade continua sendo mudança de horário.
   */
  const resolvePointerDate = useCallback(
    (clientX: number, clientY: number, fallback: string) => {
      if (isDayVariant) {
        for (let index = 0; index < columnsRef.current.length; index += 1) {
          const column = columnsRef.current[index];
          if (!column) continue;
          const rect = column.getBoundingClientRect();
          if (clientY >= rect.top && clientY <= rect.bottom) {
            return weekDates[index] ?? fallback;
          }
        }
        return fallback;
      }

      for (let index = 0; index < columnsRef.current.length; index += 1) {
        const column = columnsRef.current[index];
        if (!column) continue;
        const rect = column.getBoundingClientRect();
        if (clientX >= rect.left && clientX <= rect.right) {
          return weekDates[index] ?? fallback;
        }
      }
      return fallback;
    },
    [isDayVariant, weekDates],
  );

  const handlePointerMove = useCallback(
    (event: PointerEvent) => {
      const state = dragRef.current;
      if (!state || state.pointerId !== event.pointerId) return;

      const dx = event.clientX - state.startX;
      const dy = event.clientY - state.startY;
      if (!state.active && Math.abs(dx) < 4 && Math.abs(dy) < 4) return;

      // Autoscroll vertical ao arrastar perto das bordas da grade.
      const scroll = scrollRef.current;
      if (scroll) {
        const rect = scroll.getBoundingClientRect();
        if (event.clientY < rect.top + 56) scroll.scrollTop -= 16;
        else if (event.clientY > rect.bottom - 56) scroll.scrollTop += 16;
      }

      // deltaYToMinutes já entrega o passo de 15 min.
      const deltaMinutes = deltaYToMinutes(dy, hourHeight);
      const targetDate = resolvePointerDate(
        event.clientX,
        event.clientY,
        state.targetDate,
      );

      const next: DragState =
        state.kind === "resize"
          ? {
              ...state,
              active: true,
              targetDate,
              startMin: state.originStartMin,
              endMin: clampBlockEnd(
                state.originEndMin + deltaMinutes,
                state.originStartMin,
              ),
            }
          : (() => {
              const startMin = clampBlockStart(
                state.originStartMin + deltaMinutes,
                state.durationMin,
              );
              return {
                ...state,
                active: true,
                targetDate,
                startMin,
                endMin: startMin + state.durationMin,
              };
            })();

      if (!state.active) suppressClickRef.current = true;
      dragRef.current = next;
      setDrag(next);
    },
    [resolvePointerDate],
  );

  const handlePointerUp = useCallback(
    (event: PointerEvent) => {
      const state = dragRef.current;
      if (!state || state.pointerId !== event.pointerId) return;

      dragRef.current = null;
      setDrag(null);
      if (state.active) commitDrag(state);
    },
    [commitDrag],
  );

  useEffect(() => {
    if (!drag) return;
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
    };
  }, [drag, handlePointerMove, handlePointerUp]);

  // Alternar o formato (semana ⇄ dia empilhado) troca a lista de colunas: zera
  // as referências para não resolver a data em um elemento antigo.
  useEffect(() => {
    columnsRef.current = [];
  }, [variant]);

  const beginDrag = useCallback(
    (event: ReactPointerEvent<HTMLElement>, block: DayTimeBlock, kind: DragKind) => {
      if (event.button !== undefined && event.button !== 0) return;
      event.stopPropagation();
      suppressClickRef.current = false;

      const state: DragState = {
        kind,
        noteId: block.id,
        routineId: block.routineId,
        fromDate: block.dateStr,
        originStartMin: block.startMin,
        originEndMin: block.endMin,
        durationMin: block.durationMin,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        active: false,
        targetDate: block.dateStr,
        startMin: block.startMin,
        endMin: block.endMin,
      };

      dragRef.current = state;
      setDrag(state);
    },
    [],
  );

  const openCreateDialog = useCallback(
    (
      dateStr: string,
      startTime?: string,
      endTime?: string,
      createMode: TimeBlockingCreateMode = "task",
    ) => {
      const start = startTime
        ? (parseTimeToMinutes(startTime) ?? suggestStartMinutes(blocksByDate[dateStr] ?? []))
        : suggestStartMinutes(blocksByDate[dateStr] ?? []);
      setDialog({
        mode: "create",
        date: dateStr,
        createMode,
        startTime: startTime ?? formatMinutesToTime(start),
        endTime:
          endTime ??
          formatMinutesToTime(Math.min(MINUTES_PER_DAY, start + DEFAULT_BLOCK_MINUTES)),
      });
    },
    [blocksByDate],
  );

  const previewStartMin = drag?.active ? drag.startMin : 0;
  const previewEndMin = drag?.active ? drag.endMin : 0;

  /**
   * Clique/arraste no espaço vazio da coluna: abre o diálogo já no horário do
   * ponteiro (na janela visível da grade). Arrastar escolhe o intervalo; o
   * diálogo pergunta se vira tarefa do dia ou rotina recorrente.
   */
  const beginSlotDrag = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>, dateStr: string) => {
      if (event.button !== undefined && event.button !== 0) return;
      // Blocos e o botão "+" têm fluxo próprio.
      if ((event.target as HTMLElement).closest("button")) return;

      const rect = event.currentTarget.getBoundingClientRect();
      const range = resolveSlotRangeFromOffset(
        event.clientY - rect.top,
        timeWindow,
        hourHeight,
      );
      const draft: SlotDraft = {
        date: dateStr,
        startMin: range.startMin,
        endMin: range.endMin,
        kind: "click",
      };

      slotPointerRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startMin: range.startMin,
      };
      swipeRef.current = null;
      slotRef.current = draft;
      setSlotDraft(draft);
    },
    [timeWindow, hourHeight],
  );

  const clearSlotDraft = useCallback(() => {
    slotPointerRef.current = null;
    slotRef.current = null;
    setSlotDraft(null);
  }, []);

  const handleSlotPointerMove = useCallback((event: PointerEvent) => {
    const pointer = slotPointerRef.current;
    const current = slotRef.current;
    if (!pointer || !current || pointer.pointerId !== event.pointerId) return;

    const dx = event.clientX - pointer.startX;
    const dy = event.clientY - pointer.startY;

    // No formato de dia o deslize horizontal troca de dia em vez de criar um
    // bloco. A intenção vem do classificador de gesto (mesma regra do resto do
    // mobile); o swipe prevalece sobre o arraste vertical e só dispara uma vez.
    if (isDayVariant && onNavigateDays && !swipeRef.current) {
      if (resolveTimeBlockGesture({ dx, dy }) === "horizontal-swipe") {
        swipeRef.current = { pointerId: event.pointerId };
        clearSlotDraft();
        onNavigateDays(dx > 0 ? -1 : 1);
        return;
      }
    }

    if (current.kind === "click" && Math.abs(dy) < 4) return;

    const scroll = scrollRef.current;
    if (scroll) {
      const rect = scroll.getBoundingClientRect();
      if (event.clientY < rect.top + 56) scroll.scrollTop -= 16;
      else if (event.clientY > rect.bottom - 56) scroll.scrollTop += 16;
    }

    const delta = snapMinutes(pixelsToMinutes(dy, hourHeight));
    const movedStart = clampBlockStart(
      pointer.startMin + delta,
      MIN_BLOCK_MINUTES,
    );
    const startMin =
      delta === 0
        ? pointer.startMin
        : Math.min(pointer.startMin, movedStart);
    const endMin =
      delta === 0
        ? clampBlockEnd(pointer.startMin + DEFAULT_BLOCK_MINUTES, pointer.startMin)
        : clampBlockEnd(Math.max(pointer.startMin, movedStart), startMin);

    const next: SlotDraft = {
      ...current,
      kind: delta === 0 ? "click" : "pointer",
      startMin,
      endMin,
    };
    slotRef.current = next;
    setSlotDraft(next);
  }, [isDayVariant, onNavigateDays, clearSlotDraft, hourHeight]);

  const handleSlotPointerUp = useCallback(
    (event: PointerEvent) => {
      // Swipe já resolvido no move: não abre o diálogo de criação.
      if (swipeRef.current?.pointerId === event.pointerId) {
        swipeRef.current = null;
        clearSlotDraft();
        return;
      }

      const pointer = slotPointerRef.current;
      const current = slotRef.current;
      if (!pointer || pointer.pointerId !== event.pointerId) return;

      clearSlotDraft();
      if (!current) return;

      openCreateDialog(
        current.date,
        formatMinutesToTime(current.startMin),
        formatMinutesToTime(current.endMin),
        "task",
      );
    },
    [clearSlotDraft, openCreateDialog],
  );

  const handleSlotPointerCancel = useCallback(() => {
    swipeRef.current = null;
    clearSlotDraft();
  }, [clearSlotDraft]);

  useEffect(() => {
    if (!slotDraft) return;
    window.addEventListener("pointermove", handleSlotPointerMove);
    window.addEventListener("pointerup", handleSlotPointerUp);
    // `pointercancel` acontece quando o gesto vira scroll no toque: cancela sem
    // abrir o diálogo, senão o dedo "rolar" a grade criaria um bloco.
    window.addEventListener("pointercancel", handleSlotPointerCancel);
    return () => {
      window.removeEventListener("pointermove", handleSlotPointerMove);
      window.removeEventListener("pointerup", handleSlotPointerUp);
      window.removeEventListener("pointercancel", handleSlotPointerCancel);
    };
  }, [slotDraft, handleSlotPointerMove, handleSlotPointerUp, handleSlotPointerCancel]);

  const dialogNote = useMemo(() => {
    if (!dialog?.noteId) return null;
    const notes = notesByDate[dialog.date] ?? [];
    return notes.find((note) => note.id === dialog.noteId) ?? null;
  }, [dialog, notesByDate]);

  /**
   * Rotina do bloco: a prévia carrega o `routineId` direto; a ocorrência do
   * dia também. Título e horário vêm do template, o resto (subtarefas do dia,
   * conclusão) continua sendo da nota.
   */
  const dialogRoutine = useMemo(() => {
    const routineId = dialogNote?.routineId;
    return routineId ? routinesById.get(routineId) ?? null : null;
  }, [dialogNote, routinesById]);

  // Título e horário exibidos no diálogo da rotina são os do template: uma
  // prévia pode estar desatualizada em relação ao menu de rotinas.
  const dialogDate = dialog?.date ?? null;
  const dialogDisplayNote = useMemo<NoteBlock | null>(() => {
    if (!dialogNote) return null;
    if (!dialogRoutine || !dialogDate) return dialogNote;

    const schedule = routineScheduleOnDate(dialogRoutine, dialogDate);
    return {
      ...dialogNote,
      text: dialogRoutine.text,
      startTime: schedule?.startTime,
      endTime: schedule?.endTime,
    };
  }, [dialogNote, dialogRoutine, dialogDate]);

  /** Notas completas do dia do bloco (subtarefas incluídas). */
  const dialogDayNotes = useMemo(
    () =>
      (dayNotesByDate ?? notesByDate)[dialog?.date ?? selectedDateStr] ?? [],
    [dayNotesByDate, notesByDate, dialog, selectedDateStr],
  );

  const handleCreate = useCallback(
    (draft: TimeBlockingTaskDraft) => {
      onAddNote(draft.date, {
        // Título vazio deixaria o bloco invisível (a grade só mostra texto).
        text: draft.text.trim() || "Novo bloco",
        startTime: draft.startTime,
        endTime: draft.endTime,
      });
    },
    [onAddNote],
  );

  /**
   * Criação a partir de um slot vazio: o diálogo pergunta tarefa ou rotina, e a
   * rotina nasce repetindo nos dias escolhidos, no horário do slot.
   */
  const handleCreateRoutine = useCallback(
    (draft: TimeBlockingTaskDraft) => {
      const config = draft.routine;
      if (!onAddRoutine || !config) return;
      onAddRoutine(draft.text.trim() || "Nova rotina", {
        type: config.type,
        ...(config.days ? { days: config.days } : {}),
        ...(config.weekInterval ? { weekInterval: config.weekInterval } : {}),
        ...(config.monthDays ? { monthDays: config.monthDays } : {}),
        ...(config.lastDayOfMonth ? { lastDayOfMonth: true } : {}),
        ...(config.moonPhase ? { moonPhase: config.moonPhase } : {}),
        ...(config.subtasks ? { subtasks: config.subtasks } : {}),
        startTime: draft.startTime,
        endTime: draft.endTime,
      });
    },
    [onAddRoutine],
  );

  const handleSave = useCallback(
    (draft: TimeBlockingTaskDraft) => {
      if (!dialog?.noteId) return;

      // Bloco de rotina: o diálogo edita o template (horário/título valem para
      // as próximas ocorrências). O check de conclusão continua sendo do dia.
      const routineId = dialogNote?.routineId;
      if (routineId) {
        onScheduleRoutine?.(routineId, {
          startTime: draft.startTime,
          endTime: draft.endTime,
          date: draft.date,
        });
        if (draft.text && draft.text !== dialogRoutine?.text) {
          onUpdateRoutineText?.(routineId, draft.text);
        }
        if (
          !isRoutinePreviewId(dialog.noteId) &&
          dialogNote.isCheckbox &&
          draft.completed !== dialogNote.completed
        ) {
          onUpdateNote(dialog.date, dialog.noteId, { completed: draft.completed });
        }
        return;
      }

      const textChanged = draft.text !== (dialogNote?.text ?? "");

      if (draft.date !== dialog.date) {
        onMoveNote(dialog.date, dialog.noteId, {
          date: draft.date,
          startTime: draft.startTime,
          endTime: draft.endTime,
        });
        if (textChanged) {
          onUpdateNote(draft.date, dialog.noteId, { text: draft.text });
        }
        if (dialogNote?.isCheckbox && draft.completed !== dialogNote.completed) {
          onUpdateNote(draft.date, dialog.noteId, { completed: draft.completed });
        }
        return;
      }

      onUpdateNote(dialog.date, dialog.noteId, {
        ...(textChanged ? { text: draft.text } : {}),
        startTime: draft.startTime,
        endTime: draft.endTime,
        ...(dialogNote?.isCheckbox ? { completed: draft.completed } : {}),
      });
    },
    [dialog, dialogNote, dialogRoutine, onMoveNote, onUpdateNote, onScheduleRoutine, onUpdateRoutineText],
  );

  /**
   * Rotina editada pelo menu completo do diálogo: o patch é o template inteiro
   * (recorrência, horários, subtarefas). Sem `onUpdateRoutine`, mantém o
   * caminho antigo (horário e título separados) para o bloco continuar
   * editável em telas que não passam a prop.
   */
  const handleSaveRoutine = useCallback(
    (routineId: string, updates: Partial<Routine>) => {
      if (onUpdateRoutine) {
        onUpdateRoutine(routineId, updates);
        return;
      }

      const dateStr = dialog?.date;
      onScheduleRoutine?.(routineId, {
        startTime: updates.startTime,
        endTime: updates.endTime,
        date: dateStr,
      });
      if (updates.text) onUpdateRoutineText?.(routineId, updates.text);
    },
    [onUpdateRoutine, onScheduleRoutine, onUpdateRoutineText, dialog],
  );

  const handleDelete = useCallback(() => {
    if (!dialog?.noteId) return;
    onRemoveNote(dialog.date, dialog.noteId);
  }, [dialog, onRemoveNote]);

  /**
   * Nova subtarefa pela edição do bloco: nasce como nota filha do dia (mesma
   * linha que a lista do dia mostra), então continua editável fora da grade.
   */
  const handleCreateSubtask = useCallback(
    (dateStr: string, parentId: string, text: string) => {
      onCreateSubtask?.(dateStr, parentId, text);
    },
    [onCreateSubtask],
  );

  const handleBlockClick = useCallback(
    (_event: React.MouseEvent<HTMLButtonElement>, block: DayTimeBlock) => {
      if (suppressClickRef.current) {
        suppressClickRef.current = false;
        return;
      }
      setDialog({ mode: "edit", date: block.dateStr, noteId: block.id });
    },
    [],
  );

  const unscheduled = useMemo(() => {
    const result: Array<{ date: string; notes: NoteBlock[] }> = [];
    // Cada rotina aparece uma única vez: as prévias se repetem em todo dia
    // futuro em que ela ocorre, mas o chip agenda a rotina (não o dia).
    const seenRoutineIds = new Set<string>();

    for (const dateStr of weekDates) {
      const scheduledIds = new Set((blocksByDate[dateStr] ?? []).map((block) => block.id));
      const pending = (notesByDate[dateStr] ?? []).filter((note) => {
        if (note.parentId || scheduledIds.has(note.id) || resolveNoteTimes(note)) {
          return false;
        }
        if (note.text.trim().length === 0) return false;
        if (!note.routineId) return true;
        if (seenRoutineIds.has(note.routineId)) return false;
        seenRoutineIds.add(note.routineId);
        return true;
      });
      if (pending.length > 0) result.push({ date: dateStr, notes: pending });
    }
    return result;
  }, [weekDates, blocksByDate, notesByDate]);

  const scheduleUnscheduled = useCallback(
    (dateStr: string, note: NoteBlock) => {
      const start = suggestStartMinutes(blocksByDate[dateStr] ?? []);
      const schedule = {
        startTime: formatMinutesToTime(start),
        endTime: formatMinutesToTime(start + 30),
      };

      // Bloco de rotina (prévia de dia futuro ou ocorrência do dia): agenda a
      // própria rotina, então o horário permanece nas próximas ocorrências.
      if (note.routineId) {
        onScheduleRoutine?.(note.routineId, { ...schedule, date: dateStr });
        return;
      }

      onUpdateNote(dateStr, note.id, schedule);
    },
    [blocksByDate, onUpdateNote, onScheduleRoutine],
  );

  const currentTimeTop =
    nowMinutes >= timeWindow.startMin && nowMinutes <= timeWindow.endMin
      ? minutesToPixels(nowMinutes - windowStartMinutes, hourHeight)
      : null;

  /** Rótulo completo do dia (cabeçalho das colunas empilhadas). */
  const formatDayHeading = (dateStr: string) => {
    const date = parseDateFromURL(dateStr);
    return `${WEEKDAY_LABELS_SHORT[date.getDay()]}, ${date.getDate()} de ${MONTH_LABELS_FULL[date.getMonth()]}`;
  };

  /** Marca d'água de "agora": só no dia de hoje e dentro da janela visível. */
  const renderNowLine = () => {
    if (currentTimeTop === null) return null;
    return (
      <div className="time-blocking-now-line" style={{ top: currentTimeTop }}>
        <span className="time-blocking-now-dot" />
      </div>
    );
  };

  /** Cartões e prévias de um dia; a coluna (semana) e a faixa (dia) reusam. */
  const renderDayBlocks = (dateStr: string) => {
    const dayBlocks = blocksByDate[dateStr] ?? [];

    return (
      <>
        {dayBlocks.map((block) => {
          const isDragging = Boolean(drag?.active && drag.noteId === block.id);
          const density = resolveTimeBlockDensity(block.durationMin);
          const subtaskCount = subtaskCountByParent.get(block.id) ?? 0;
          const classes = [
            "time-blocking-block",
            `time-blocking-block--c${block.categoryIndex}`,
            `is-${density}`,
            block.completed ? "is-completed" : "",
            isDragging ? "is-dragging" : "",
            block.isRoutinePreview ? "is-routine" : "",
          ]
            .filter(Boolean)
            .join(" ");

          return (
            <button
              key={block.id}
              type="button"
              className={classes}
              style={blockStyle(block, windowStartMinutes, hourHeight)}
              onPointerDown={(event) => beginDrag(event, block, "move")}
              onClick={(event) => handleBlockClick(event, block)}
              title={`${removeTags(block.text)} · ${block.startTime}–${block.endTime}${
                block.isRoutinePreview ? " · rotina" : ""
              }${subtaskCount > 0 ? ` · ${subtaskCount} subtarefa${subtaskCount === 1 ? "" : "s"}` : ""}`}
            >
              {/* O horário fica na posição/altura do bloco (e no tooltip); o
                  cartão mostra só o texto da nota. */}
              <span className="time-blocking-block-title">
                {removeTags(block.text) || "Sem título"}
              </span>
              {density === "full" && (
                <span className="time-blocking-block-meta">
                  {block.isRoutinePreview ? "Rotina" : ""}
                  {block.isRoutinePreview && block.category ? " · " : ""}
                  {block.category ? `#${block.category}` : ""}
                  {!block.isRoutinePreview && !block.category ? "Sem categoria" : ""}
                  {subtaskCount > 0 && !block.isRoutinePreview
                    ? `${block.category ? " · " : ""}${subtaskCount} subtarefa${subtaskCount === 1 ? "" : "s"}`
                    : ""}
                  {block.endsNextDay ? " · termina no dia seguinte" : ""}
                </span>
              )}
              <span
                className="time-blocking-resize-handle"
                role="presentation"
                onPointerDown={(event) => beginDrag(event, block, "resize")}
              />
            </button>
          );
        })}

        {drag?.active && drag.targetDate === dateStr && (
          <div
            className={`time-blocking-preview ${drag.kind === "resize" ? "is-resize" : "is-move"}`}
            style={{
              top: minutesToPixels(previewStartMin - windowStartMinutes, hourHeight),
              height: Math.max(
                22,
                minutesToPixels(previewEndMin - previewStartMin, hourHeight) - 3,
              ),
            }}
          >
            <span>
              {formatMinutesToTime(previewStartMin)} – {formatMinutesToTime(previewEndMin)}
            </span>
          </div>
        )}

        {slotDraft?.date === dateStr && (
          <div
            className="time-blocking-preview is-slot"
            style={{
              top: minutesToPixels(slotDraft.startMin - windowStartMinutes, hourHeight),
              height: Math.max(
                22,
                minutesToPixels(slotDraft.endMin - slotDraft.startMin, hourHeight) - 3,
              ),
            }}
          >
            <span>
              {formatMinutesToTime(slotDraft.startMin)} –{" "}
              {formatMinutesToTime(slotDraft.endMin)}
            </span>
          </div>
        )}
      </>
    );
  };

  return (
    <div className={`time-blocking${isDayVariant ? " time-blocking--day" : ""}`}>
      {showToolbar && (
      <header className="time-blocking-toolbar">
        <div className="time-blocking-toolbar-nav">
          <button
            type="button"
            className="calendar-nav-btn"
            onClick={() => onNavigateWeek(-1)}
            title="Semana anterior"
            aria-label="Semana anterior"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
          <h2 className="calendar-view-title">{weekLabel}</h2>
          <button
            type="button"
            className="calendar-nav-btn"
            onClick={() => onNavigateWeek(1)}
            title="Próxima semana"
            aria-label="Próxima semana"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
          <button
            type="button"
            className="btn btn-secondary calendar-view-today-btn"
            onClick={onGoToToday}
          >
            Hoje
          </button>
        </div>

        <div className="time-blocking-toolbar-actions">
          {/* A troca Lista/Time blocking é do desktop; no mobile o formato da
              semana é escolhido fora da grade (ícone ao lado do calendário). */}
          {!isDayVariant && onSwitchToList && (
            <div
              className="agenda-view-switcher time-blocking-switcher"
              role="group"
              aria-label="Visualização da semana"
            >
              <button
                type="button"
                className="agenda-view-switcher-btn"
                onClick={onSwitchToList}
                title="Ver a semana em lista"
              >
                Lista
              </button>
              <button
                type="button"
                className="agenda-view-switcher-btn active"
                aria-pressed
                title="Time blocking (ativo)"
              >
                Time blocking
              </button>
            </div>
          )}
          <button
            type="button"
            className={`btn btn-primary time-blocking-add-btn${isDayVariant ? " time-blocking-add-btn--compact" : ""}`}
            onClick={() => openCreateDialog(selectedDateStr)}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            {!isDayVariant && <span>Novo bloco</span>}
          </button>
        </div>
      </header>
      )}

      {isDayVariant ? (
        <div className="time-blocking-scroll time-blocking-scroll--day" ref={scrollRef}>
          <div className="time-blocking-day-stack">
            {weekDates.map((dateStr, dayIndex) => {
              const date = parseDateFromURL(dateStr);
              const isToday = dateStr === todayStr;
              const isSelected = dateStr === selectedDateStr;
              const dayBlocks = blocksByDate[dateStr] ?? [];

              return (
                <section
                  key={dateStr}
                  className={[
                    "time-blocking-day-band",
                    isToday ? "is-today" : "",
                    isSelected ? "is-selected" : "",
                    drag?.active && drag.targetDate === dateStr ? "is-drop-target" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  data-date={dateStr}
                  aria-label={formatDayHeading(dateStr)}
                >
                  <header className="time-blocking-day-band-header">
                    <button
                      type="button"
                      className="time-blocking-day-band-title"
                      onClick={() => onSelectDate(date)}
                      title={`Selecionar ${date.getDate()} de ${MONTH_LABELS_FULL[date.getMonth()]}`}
                    >
                      <span className="time-blocking-day-band-name">
                        {formatDayHeading(dateStr)}
                      </span>
                      <span className="time-blocking-day-meta">
                        {dayBlocks.length === 0
                          ? "livre"
                          : `${dayBlocks.length} ${dayBlocks.length === 1 ? "bloco" : "blocos"}`}
                      </span>
                    </button>
                    <button
                      type="button"
                      className="time-blocking-column-add"
                      title="Adicionar tarefa neste dia"
                      aria-label={`Adicionar tarefa em ${date.getDate()}`}
                      onClick={() => openCreateDialog(dateStr)}
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <line x1="12" y1="5" x2="12" y2="19" />
                        <line x1="5" y1="12" x2="19" y2="12" />
                      </svg>
                    </button>
                  </header>

                  <div className="time-blocking-day-band-grid">
                    <div
                      className="time-blocking-hours"
                      style={{ height: windowHeight }}
                      aria-hidden
                    >
                      {hourMarks.map((mark) => (
                        <div
                          key={mark}
                          className="time-blocking-hour-label"
                          style={{ top: minutesToPixels(mark - windowStartMinutes, hourHeight) }}
                        >
                          {String(Math.floor(mark / 60)).padStart(2, "0")}:00
                        </div>
                      ))}
                    </div>

                    <div
                      ref={(element) => {
                        columnsRef.current[dayIndex] = element;
                      }}
                      className={[
                        "time-blocking-column",
                        "time-blocking-column--day",
                        isToday ? "is-today" : "",
                        isSelected ? "is-selected" : "",
                        drag?.active && drag.targetDate === dateStr ? "is-drop-target" : "",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                      style={{ height: windowHeight }}
                      onPointerDown={(event) => beginSlotDrag(event, dateStr)}
                    >
                      {isToday && renderNowLine()}
                      {renderDayBlocks(dateStr)}
                    </div>
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="time-blocking-scroll" ref={scrollRef}>
          <div className="time-blocking-surface">
            <div className="time-blocking-corner" aria-hidden>
              GMT-3
            </div>

            {weekDates.map((dateStr) => {
              const date = parseDateFromURL(dateStr);
              const isToday = dateStr === todayStr;
              const isSelected = dateStr === selectedDateStr;
              const dayBlocks = blocksByDate[dateStr] ?? [];
              return (
                <button
                  key={dateStr}
                  type="button"
                  className={`time-blocking-day-header ${isToday ? "is-today" : ""} ${isSelected ? "is-selected" : ""}`}
                  onClick={() => onSelectDate(date)}
                  title={`Selecionar ${date.getDate()} de ${MONTH_LABELS_FULL[date.getMonth()]}`}
                >
                  <span className="time-blocking-day-name">
                    {WEEKDAY_LABELS_SHORT[date.getDay()]}
                  </span>
                  <span className="time-blocking-day-meta">
                    {String(date.getDate()).padStart(2, "0")}
                    {" · "}
                    {dayBlocks.length === 0
                      ? "livre"
                      : `${dayBlocks.length} ${dayBlocks.length === 1 ? "bloco" : "blocos"}`}
                  </span>
                </button>
              );
            })}

            <div className="time-blocking-hours" style={{ height: windowHeight }}>
              {hourMarks.map((mark) => (
                <div
                  key={mark}
                  className="time-blocking-hour-label"
                  style={{ top: minutesToPixels(mark - windowStartMinutes, hourHeight) }}
                >
                  {String(Math.floor(mark / 60)).padStart(2, "0")}:00
                </div>
              ))}
            </div>

            {weekDates.map((dateStr, index) => {
              const date = parseDateFromURL(dateStr);
              const isToday = dateStr === todayStr;
              const isSelected = dateStr === selectedDateStr;

              return (
                <div
                  key={dateStr}
                  ref={(element) => {
                    columnsRef.current[index] = element;
                  }}
                  className={[
                    "time-blocking-column",
                    isToday ? "is-today" : "",
                    isSelected ? "is-selected" : "",
                    drag?.active && drag.targetDate === dateStr ? "is-drop-target" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  data-date={dateStr}
                  style={{ height: windowHeight }}
                  onPointerDown={(event) => beginSlotDrag(event, dateStr)}
                >
                  <button
                    type="button"
                    className="time-blocking-column-add"
                    title="Adicionar tarefa neste dia"
                    aria-label={`Adicionar tarefa em ${date.getDate()}`}
                    onClick={() => openCreateDialog(dateStr)}
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <line x1="12" y1="5" x2="12" y2="19" />
                      <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                  </button>

                  {isToday && renderNowLine()}
                  {renderDayBlocks(dateStr)}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {drag?.active && (
        <div className="time-blocking-drag-hint" role="status" aria-live="polite">
          {formatMinutesToTime(drag.startMin)} – {formatMinutesToTime(drag.endMin)}
          {" · "}
          {WEEKDAY_LABELS_SHORT[parseDateFromURL(drag.targetDate).getDay()]}{" "}
          {parseDateFromURL(drag.targetDate).getDate()}
          {" · "}
          {drag.kind === "resize" ? "redimensionando" : "movendo"}
        </div>
      )}

      {slotDraft?.kind === "pointer" && (
        <div className="time-blocking-drag-hint" role="status" aria-live="polite">
          {formatMinutesToTime(slotDraft.startMin)} – {formatMinutesToTime(slotDraft.endMin)}
          {" · "}
          {WEEKDAY_LABELS_SHORT[parseDateFromURL(slotDraft.date).getDay()]}{" "}
          {parseDateFromURL(slotDraft.date).getDate()}
          {" · solte para escolher tarefa ou rotina"}
        </div>
      )}

      {unscheduled.length > 0 && (
        <div className="time-blocking-unscheduled">
          <span className="time-blocking-unscheduled-label">Sem horário</span>
          <div className="time-blocking-unscheduled-items">
            {unscheduled.flatMap(({ date, notes }) =>
              notes.slice(0, 3).map((note) => (
                <button
                  key={note.id}
                  type="button"
                  className="time-blocking-unscheduled-item"
                  title="Agendar esta tarefa"
                  onClick={() => scheduleUnscheduled(date, note)}
                >
                  <span className="time-blocking-unscheduled-day">
                    {WEEKDAY_LABELS_SHORT[parseDateFromURL(date).getDay()]}
                  </span>
                  {removeTags(note.text)}
                </button>
              )),
            )}
          </div>
        </div>
      )}

      <footer className="time-blocking-footer">
        <div className="time-blocking-legend">
          {categories.length === 0 ? (
            <span className="time-blocking-legend-empty">
              Use #tags nas tarefas para colorir os blocos.
            </span>
          ) : (
            categories.slice(0, 8).map((category) => (
              <span key={category.key || "none"} className="time-blocking-legend-item">
                <span
                  className={`time-blocking-legend-dot time-blocking-block--c${category.colorIndex}`}
                  aria-hidden
                />
                {category.label}
              </span>
            ))
          )}
        </div>
        <span className="time-blocking-footer-meta">
          {loading
            ? "Carregando tarefas…"
            : `${allBlocks.length} ${allBlocks.length === 1 ? "bloco agendado" : "blocos agendados"} · precisão de ${TIME_SNAP_MINUTES} min`}
        </span>
      </footer>

      <TimeBlockingTaskDialog
        isOpen={dialog !== null}
        mode={dialog?.mode ?? "create"}
        date={dialog?.date ?? selectedDateStr}
        note={dialogDisplayNote}
        routine={dialogRoutine}
        dayNotes={dialogDayNotes}
        defaultStartTime={dialog?.startTime}
        defaultEndTime={dialog?.endTime}
        categories={categories}
        createMode={dialog?.createMode ?? "task"}
        canCreateRoutine={Boolean(onAddRoutine)}
        onClose={() => setDialog(null)}
        onCreate={handleCreate}
        onCreateRoutine={handleCreateRoutine}
        onSave={handleSave}
        onDelete={
          dialog?.mode === "edit" && dialog.noteId && !isRoutinePreviewId(dialog.noteId)
            ? handleDelete
            : undefined
        }
        onSaveRoutine={handleSaveRoutine}
        onDeleteRoutine={onRemoveRoutine}
        onUpdateNote={onUpdateNote}
        onRemoveNote={onRemoveNote}
        onCreateSubtask={handleCreateSubtask}
      />
    </div>
  );
}
