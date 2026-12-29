import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from "react";
import type { RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import type { NoteBlock } from "@shared/types";
import { generateId, formatDateForURL } from "@shared/utils/dateUtils";
import { getWelcomeNotes, hasWelcomeNotes } from "@shared/constants/welcomeNotes";
import { welcomeOnboardingRemote } from "@api/welcomeOnboarding";
import {
  ensureLocalWelcomeDeviceState,
  loadLocalWelcomeOnboardingState,
  markLocalWelcomeInserted,
  mergeWelcomeNotes,
  resolveWelcomeInsertionMode,
  setLocalWelcomeDeviceState,
  shouldInsertWelcomeForDate,
  type WelcomeDeviceType,
} from "@shared/utils/welcomeOnboarding";
import { sanitizeNoteBlock } from "@shared/utils/validation";
import { computeDayProgress } from "@shared/utils/dayProgress";
import { devLog } from "@shared/utils/logger";
import { resolveCompletedAt } from "@shared/utils/completionTimestamp";
import { STORAGE_KEYS } from "@shared/utils/localStorageSync";
import { filterByText } from "@shared/utils/filterByText";
import { useAuth } from "@core/auth";
import { useRealtimeChannel } from "@core/realtime";
import { useDebouncedUpdate } from "@shared/hooks/useDebouncedUpdate";
import { useDebouncedCallback } from "@shared/hooks/useDebouncedCallback";
import { useLocalFallbackSync } from "@shared/hooks/useLocalFallbackSync";
import { useLocalMutationGuard } from "@shared/hooks/useLocalMutationGuard";
import { useRefMirroredSetter } from "@shared/hooks/useRefMirroredSetter";
import { useIdentityReset } from "@shared/hooks/useIdentityReset";
import { useFeatureRuntime } from "@features/providers/FeatureRuntime";
import {
  localAdapter,
  mapDbNoteToNoteBlock,
  remoteAdapter,
  type DbNoteRow,
  type DbNoteUpdate,
} from "@api/notes";
import { notesActions } from "./actions";
import { notesReducer } from "./reducer";
import {
  applyCompletion,
  collectDescendantIds,
  resolveChildInsertIndex,
  resolveIndentParent,
} from "../domain/subtasks";
import { syncRoutineNotesForDate } from "../domain/routineGeneration";
import { collapseRoutineOccurrences } from "../domain/routineOccurrenceDedupe";
import { diffNotesForSync } from "../domain/noteSyncDiff";
import {
  appendMissingRoutineOccurrences,
  isRoutineMaterializationDay,
  isRoutineSyncDay,
} from "../domain/routineOccurrencePolicy";
import { sortImportantFirst } from "../domain/noteSorting";
import {
  selectExpandedNoteIds,
  selectFocusedNoteId,
  selectIsNotesLoaded,
  selectNotes,
  selectNotesDate,
} from "./selectors";
import {
  isDayNotesReady,
  resolveDayNotesLoaded,
  resolveVisibleDayNotes,
} from "../domain/dayNotesCache";
import { initialNotesState } from "./state";

const TEXT_UPDATE_DEBOUNCE_MS = 350;

export interface NotesProviderProps {
  date: string;
  isMobile: boolean;
  getRoutinesForDate?: (date: Date) => NoteBlock[];
  /** Muda quando o template das rotinas muda; dispara a sincronização do dia. */
  routinesSignature?: string;
  children: ReactNode;
}

export interface NotesContextValue {
  notes: NoteBlock[];
  focusedNoteId: string | null;
  isLoaded: boolean;
  setNotes: (
    nextNotesOrUpdater: NoteBlock[] | ((prev: NoteBlock[]) => NoteBlock[]),
  ) => void;
  setFocusedNoteId: (noteId: string | null) => void;
  filterNotes: (searchQuery: string) => NoteBlock[];
  reorderNotes: (fromId: string, toId: string) => Promise<boolean>;
  getProgress: () => { completedCount: number; totalCheckboxes: number };
  updateNote: (id: string, updates: Partial<NoteBlock>) => Promise<boolean>;
  addNote: (
    afterId?: string,
    isCheckbox?: boolean,
    initial?: {
      id?: string;
      text?: string;
      completed?: boolean;
      completedAt?: string;
      parentId?: string;
      startTime?: string;
      endTime?: string;
      projectId?: string;
      sourceId?: string;
    },
  ) => Promise<string | null>;
  removeNote: (id: string) => Promise<boolean>;
  indentNote: (id: string) => Promise<boolean>;
  outdentNote: (id: string) => Promise<boolean>;
  expandedNoteIds: string[];
  toggleExpanded: (id: string) => void;
  addChildNote: (parentId: string) => Promise<string | null>;
  syncRoutineNotes: () => Promise<void>;
}

const NotesContext = createContext<NotesContextValue | undefined>(undefined);

export function NotesProvider({
  date,
  isMobile,
  getRoutinesForDate,
  routinesSignature,
  children,
}: NotesProviderProps) {
  const { user, authReady } = useAuth();
  const { notifyFeedback } = useFeatureRuntime();
  const userId = user?.id;

  const [state, dispatch] = useReducer(notesReducer, initialNotesState);
  const stateNotes = selectNotes(state);
  const notesDate = selectNotesDate(state);
  const focusedNoteId = selectFocusedNoteId(state);
  const stateLoaded = selectIsNotesLoaded(state);
  const expandedNoteIds = selectExpandedNoteIds(state);

  const notesRef = useRef<NoteBlock[]>(stateNotes);

  // Cache por data: permite repintar o dia já visitado sem esperar o fetch e,
  // principalmente, nunca renderizar as notas do dia anterior no dia novo.
  const notesCacheRef = useRef<Map<string, NoteBlock[]>>(new Map());

  const dateRef = useRef(date);
  dateRef.current = date;
  const notesDateRef = useRef(notesDate);
  notesDateRef.current = notesDate;

  const cachedNotes =
    notesDate === date ? undefined : notesCacheRef.current.get(date);
  const notes = resolveVisibleDayNotes({
    stateDate: notesDate,
    stateNotes,
    currentDate: date,
    cachedNotes,
  });
  const isLoaded = resolveDayNotesLoaded({
    stateDate: notesDate,
    isLoaded: stateLoaded,
    currentDate: date,
    hasCachedNotes: Boolean(cachedNotes),
  });

  const { markLocalMutation, isLocalMutation } = useLocalMutationGuard();

  const getRoutinesForDateRef = useRef(getRoutinesForDate);
  getRoutinesForDateRef.current = getRoutinesForDate;
  const deviceType: WelcomeDeviceType = isMobile ? "mobile" : "desktop";

  const isRemote = useMemo(
    () => Boolean(userId && remoteAdapter.isAvailable()),
    [userId],
  );

  const setNotesState = useRefMirroredSetter(notesRef, dispatch, notesActions.setNotes);

  const setNotesForDateState = useCallback(
    (targetDate: string, nextNotes: NoteBlock[]) => {
      notesRef.current = nextNotes;
      notesCacheRef.current.set(targetDate, nextNotes);
      dispatch(notesActions.setNotesForDate(targetDate, nextNotes));
    },
    [],
  );

  /**
   * Escritas só valem quando o estado do store já pertence ao dia selecionado;
   * durante a troca de dia o estado ainda guarda o dia anterior.
   */
  const setNotesIfReady = useCallback(
    (nextOrUpdater: NoteBlock[] | ((prev: NoteBlock[]) => NoteBlock[])) => {
      if (!isDayNotesReady({ stateDate: notesDateRef.current, currentDate: dateRef.current })) {
        return false;
      }
      setNotesState(nextOrUpdater);
      return true;
    },
    [setNotesState],
  );

  const setFocusedNoteId = useCallback((noteId: string | null) => {
    dispatch(notesActions.setFocusedNoteId(noteId));
  }, []);

  /**
   * Reset síncrono no logoff: descarta as notas/caches da conta antes dos
   * efeitos dos providers filhos rodarem. Sem isso o dia é rematerializado
   * com rotinas da conta e as tarefas reaparecem duplicadas no login seguinte.
   */
  useIdentityReset(userId, () => {
    notesRef.current = [];
    notesCacheRef.current = new Map();
    dispatch(notesActions.setExpanded([]));
    dispatch(notesActions.setFocusedNoteId(null));
    dispatch(notesActions.setNotesForDate(dateRef.current, []));
    dispatch(notesActions.setLoaded(false));
  });

  const setLoaded = useCallback((value: boolean) => {
    dispatch(notesActions.setLoaded(value));
  }, []);

  const persistTextUpdate = useCallback(
    async (id: string, text: string) => {
      if (!userId) return;
      markLocalMutation();
      await remoteAdapter.updateFields(id, userId, { text });
    },
    [userId, markLocalMutation],
  );

  const debounced = useDebouncedUpdate<string>(
    TEXT_UPDATE_DEBOUNCE_MS,
    persistTextUpdate,
  );

  const { call: scheduleOrderUpdate } = useDebouncedCallback(
    (currentNotes: NoteBlock[], currentUserId: string, dateStr: string) => {
      remoteAdapter
        .updateOrders(
          currentNotes.map((note, order) => ({ id: note.id, order })),
          currentUserId,
          dateStr,
        )
        .catch((error) =>
          console.error("Error in batched order update:", error),
        );
    },
    500,
  );

  /**
   * Templates de rotina de um dia, com ids determinísticos (rotina + dia).
   * Reusar os mesmos ids é o que impede a mesma rotina de virar duas tarefas.
   */
  const buildRoutineTemplatesForDateString = useCallback(
    (dateStr: string) =>
      (
        getRoutinesForDateRef.current
          ? getRoutinesForDateRef.current(new Date(`${dateStr}T12:00:00`))
          : []
      )
        .map((note) => sanitizeNoteBlock(note))
        .filter((note) => note.text.trim().length > 0),
    [],
  );

  /**
   * Materializa as rotinas do dia que ainda não têm ocorrência. Não mexe no que
   * já existe: os ids são determinísticos, então rodar de novo reusa as mesmas
   * linhas e nunca duplica.
   */
  const addMissingRoutineOccurrences = useCallback(
    (dateStr: string, currentNotes: NoteBlock[]) =>
      appendMissingRoutineOccurrences(
        currentNotes,
        buildRoutineTemplatesForDateString(dateStr),
      ),
    [buildRoutineTemplatesForDateString],
  );

  useEffect(() => {
    notesRef.current = stateNotes;
    if (notesDate) notesCacheRef.current.set(notesDate, stateNotes);
  }, [notesDate, stateNotes]);

  useEffect(() => {
    if (!authReady) return;

    let active = true;

    const currentDate = date;
    // Dia já visitado: repinta do cache enquanto o fetch reconcilia.
    const cachedForDate = notesCacheRef.current.get(currentDate);
    if (cachedForDate) {
      setNotesForDateState(currentDate, cachedForDate);
      setLoaded(true);
    } else {
      // Mantém o estado anterior, mas a UI só enxerga as notas do dia atual
      // (ver resolveVisibleDayNotes), então nada do dia antigo vaza.
      setLoaded(false);
    }

    dispatch(notesActions.setExpanded([]));

    const currentUserId = userId;
    const now = new Date();
    const todayStr = formatDateForURL(now);
    const nowIso = now.toISOString();

    if (currentUserId && remoteAdapter.isAvailable()) {
      const loadNotes = async () => {
        const [fetched, onboardingState] = await Promise.all([
          remoteAdapter.load(currentUserId, currentDate),
          welcomeOnboardingRemote.getStateForDevice(currentUserId, deviceType, {
            todayStr,
            nowIso,
            localDeviceState: loadLocalWelcomeOnboardingState()[deviceType],
          }),
        ]);
        if (!active) return;

        const deviceState = onboardingState[deviceType];
        if (deviceState) setLocalWelcomeDeviceState(deviceType, deviceState);

        // Ids das boas-vindas são derivados do dia em que o onboarding começou.
        const firstSeenDate = deviceState?.firstSeenDate ?? currentDate;
        // O dia pode já conter o bloco mesmo com `insertedAt` nulo: reconhecer
        // pelos ids (determinísticos) evita reinserir e duplicar.
        const welcomeAlreadyOnDay = hasWelcomeNotes(
          fetched,
          deviceType,
          firstSeenDate,
        );

        const shouldInsertWelcome =
          !welcomeAlreadyOnDay &&
          shouldInsertWelcomeForDate(deviceState, currentDate);

        // O dia já tem o bloco, mas o marcador ficou pendente (tabela ausente,
        // erro de rede, versão antiga do app). Grava o marcador para que o
        // onboarding não fique "em aberto" e a checagem de conteúdo deixe de
        // ser necessária a cada carga.
        const needsWelcomeMarkerRepair =
          welcomeAlreadyOnDay && !deviceState?.insertedAt;

        // Antes de qualquer coisa: o dia pode ter chegado da base com a mesma
        // rotina repetida (ids aleatórios de versões antigas). Colapsar não
        // inventa histórico — só consolida o que já existe, em qualquer dia.
        const collapsed = collapseRoutineOccurrences(fetched);
        const baseNotes = collapsed.notes;

        let notesWithWelcome = baseNotes;
        if (shouldInsertWelcome) {
          const mode = resolveWelcomeInsertionMode(deviceType, onboardingState);
          notesWithWelcome = mergeWelcomeNotes(
            baseNotes,
            getWelcomeNotes(deviceType, firstSeenDate),
            mode,
          );
        }

        // Rotinas só viram tarefa no dia corrente. Em dias passados nada é
        // criado (inflaria as estatísticas) e em dias futuros também não:
        // a ocorrência nasce quando o dia chega e é aberto.
        const merged = isRoutineMaterializationDay({
          currentDate,
          today: todayStr,
        })
          ? addMissingRoutineOccurrences(currentDate, notesWithWelcome)
          : notesWithWelcome;
        const addedRoutines = merged !== notesWithWelcome;

        if (!active) return;
        setNotesForDateState(currentDate, merged);
        setLoaded(true);

        // Persist the welcomed/routine notes in the background so the first
        // paint is not blocked on extra round-trips.
        const removedIds = collapsed.removedIds;
        if (
          shouldInsertWelcome ||
          addedRoutines ||
          collapsed.changed ||
          needsWelcomeMarkerRepair
        ) {
          void (async () => {
            markLocalMutation();

            // Upsert antes do delete: as subtarefas herdadas de um pai
            // duplicado precisam já apontar para o pai oficial quando o
            // duplicado for apagado (parent_id tem ON DELETE CASCADE).
            // Só entram linhas novas/alterações de conteúdo: reescrever o dia
            // inteiro podia zerar conclusões feitas em outra aba/dispositivo.
            const plan = diffNotesForSync(fetched, merged);
            if (plan.creates.length > 0) {
              const ok = await remoteAdapter.upsertManyAt(
                plan.creates,
                currentUserId,
                currentDate,
              );
              if (!ok && shouldInsertWelcome) return;
            }
            for (const update of plan.updates) {
              await remoteAdapter.updateContent(
                update.id,
                currentUserId,
                update.fields,
              );
            }
            if (plan.orderChanges.length > 0) {
              await remoteAdapter.updateOrders(
                plan.orderChanges,
                currentUserId,
                currentDate,
              );
            }

            if (removedIds.length > 0) {
              await Promise.all(
                removedIds.map((noteId) =>
                  remoteAdapter.deleteOne(noteId, currentUserId),
                ),
              );
            }

            const insertedAt = new Date().toISOString();
            // O marcador remoto é best-effort: se a tabela não existir ou a
            // rede falhar, o estado local precisa ser gravado de qualquer
            // forma. Antes, um `marked === false` abortava aqui e o dia
            // continuava "sem boas-vindas", então cada carga reinseria o
            // bloco inteiro (ids novos a cada vez) e o usuário apagava em vão.
            const marked = await welcomeOnboardingRemote.markInserted(
              currentUserId,
              deviceType,
              insertedAt,
            );
            if (!active) return;

            const updatedDeviceState = {
              firstSeenDate,
              firstSeenAt: deviceState?.firstSeenAt ?? nowIso,
              insertedAt,
            };
            setLocalWelcomeDeviceState(deviceType, updatedDeviceState);
            welcomeOnboardingRemote.rememberDeviceState(
              currentUserId,
              deviceType,
              updatedDeviceState,
            );
            if (!marked) {
              devLog(
                "Welcome onboarding marker not persisted remotely; local state used instead.",
              );
            }
          })();
        }
      };

      loadNotes();
      return () => {
        active = false;
      };
    }

    const collapsedLocal = collapseRoutineOccurrences(
      localAdapter.load(currentDate),
    );
    if (collapsedLocal.changed) {
      localAdapter.save(currentDate, collapsedLocal.notes);
    }

    const localNotes = collapsedLocal.notes;
    const localDeviceState = ensureLocalWelcomeDeviceState(
      deviceType,
      todayStr,
      nowIso,
    );
    const localOnboardingState = loadLocalWelcomeOnboardingState();
    // No modo anônimo vale a mesma rede de segurança do modo remoto: se o dia
    // já tem o bloco (o marcador local pode ter sido perdido), não reinsere.
    const shouldInsertWelcome =
      !hasWelcomeNotes(
        localNotes,
        deviceType,
        localDeviceState.firstSeenDate,
      ) && shouldInsertWelcomeForDate(localDeviceState, currentDate);

    let notesWithWelcome = localNotes;
    if (shouldInsertWelcome) {
      const mode = resolveWelcomeInsertionMode(deviceType, localOnboardingState);
      notesWithWelcome = mergeWelcomeNotes(
        localNotes,
        getWelcomeNotes(deviceType, localDeviceState.firstSeenDate),
        mode,
      );
      markLocalWelcomeInserted(deviceType, new Date().toISOString());
    }

    // Rotinas só viram tarefa no dia corrente (ver isRoutineMaterializationDay).
    const merged = isRoutineMaterializationDay({
      currentDate,
      today: todayStr,
    })
      ? addMissingRoutineOccurrences(currentDate, notesWithWelcome)
      : notesWithWelcome;
    const safeNotes = merged.map((note) => sanitizeNoteBlock(note));
    setNotesForDateState(currentDate, safeNotes);
    localAdapter.save(currentDate, safeNotes);

    setLoaded(true);
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, userId, deviceType, authReady]);

  const userIdRef = useRef(userId);
  userIdRef.current = userId;

  useRealtimeChannel(
    "notes",
    useCallback(
      (payload: RealtimePostgresChangesPayload<Record<string, unknown>>) => {
        const currentUserId = userIdRef.current;
        const currentDate = dateRef.current;
        if (!currentUserId) return;
        if (isLocalMutation()) return;

        const eventDate = String(
          (payload.new as { date?: string })?.date ??
            (payload.old as { date?: string })?.date ??
            "",
        );
        if (eventDate !== currentDate) return;
        // Durante a troca de dia o estado ainda é do dia anterior; aplicar aqui
        // misturaria os dois dias e o load sobrescreveria mesmo assim.
        if (
          !isDayNotesReady({
            stateDate: notesDateRef.current,
            currentDate,
          })
        ) {
          return;
        }

        const eventType = payload.eventType;

        if (eventType === "INSERT") {
          const newNote = mapDbNoteToNoteBlock(payload.new as Partial<DbNoteRow>);
          setNotesState((prev) => {
            if (prev.some((note) => note.id === newNote.id)) return prev;
            const newOrder =
              (payload.new as { order?: number })?.order ?? prev.length;
            const updated = [...prev, newNote];
            return updated.sort((a, b) => {
              const aIdx = prev.findIndex((note) => note.id === a.id);
              const bIdx = prev.findIndex((note) => note.id === b.id);
              const aOrder =
                a.id === newNote.id ? newOrder : aIdx >= 0 ? aIdx : prev.length;
              const bOrder =
                b.id === newNote.id ? newOrder : bIdx >= 0 ? bIdx : prev.length;
              return aOrder - bOrder;
            });
          });
        } else if (eventType === "UPDATE") {
          const updated = mapDbNoteToNoteBlock(payload.new as Partial<DbNoteRow>);
          setNotesState((prev) =>
            prev.map((note) => (note.id === updated.id ? updated : note)),
          );
        } else if (eventType === "DELETE") {
          const deletedId = (payload.old as { id?: string })?.id;
          if (deletedId) {
            setNotesState((prev) =>
              prev.filter((note) => note.id !== deletedId),
            );
          }
        }
      },
      [isLocalMutation],
    ),
  );

  useLocalFallbackSync(STORAGE_KEYS.NOTES_PREFIX + date, notes, !!userId, isLoaded);

  const updateNote = useCallback(
    async (id: string, updates: Partial<NoteBlock>) => {
      const safeUpdates: Partial<NoteBlock> = {
        ...(updates.text !== undefined ? { text: String(updates.text) } : {}),
        ...(updates.isCheckbox !== undefined
          ? { isCheckbox: !!updates.isCheckbox }
          : {}),
        ...(updates.completed !== undefined
          ? { completed: !!updates.completed }
          : {}),
        ...(typeof updates.parentId === "string"
          ? { parentId: updates.parentId }
          : {}),
        ...(typeof updates.projectId === "string"
          ? { projectId: updates.projectId.trim() || undefined }
          : {}),
        ...(typeof updates.sourceId === "string"
          ? { sourceId: updates.sourceId }
          : {}),
      };

      // Horários: string vazia remove o bloco; `undefined` mantém o atual.
      const hasScheduleUpdate =
        updates.startTime !== undefined || updates.endTime !== undefined;
      if (hasScheduleUpdate) {
        const scheduled = sanitizeNoteBlock({
          id,
          startTime: updates.startTime,
          endTime: updates.endTime,
        });
        safeUpdates.startTime = scheduled.startTime;
        safeUpdates.endTime = scheduled.endTime;
      }

      if (
        !isDayNotesReady({
          stateDate: notesDateRef.current,
          currentDate: dateRef.current,
        })
      ) {
        return false;
      }

      const previousNotes = notesRef.current;
      const target = previousNotes.find((note) => note.id === id);
      if (!target) return false;

      const completedAt =
        safeUpdates.completed !== undefined
          ? resolveCompletedAt(safeUpdates.completed, target.completedAt)
          : undefined;

      const nextNotes =
        safeUpdates.completed !== undefined
          ? applyCompletion(
              previousNotes,
              id,
              safeUpdates.completed,
              completedAt,
            )
          : previousNotes.map((note) =>
              note.id === id ? { ...note, ...safeUpdates } : note,
            );

      setNotesState(nextNotes);
      markLocalMutation();

      if (isRemote && userId) {
        const hasPendingText = debounced.hasPending(id);
        const isTextOnlyUpdate =
          safeUpdates.text !== undefined &&
          safeUpdates.isCheckbox === undefined &&
          safeUpdates.completed === undefined &&
          !hasScheduleUpdate;

        if (!isTextOnlyUpdate && hasPendingText) {
          await debounced.flush(id);
        }

        const dbUpdates: DbNoteUpdate = {};
        if (safeUpdates.text !== undefined) dbUpdates.text = safeUpdates.text;
        if (safeUpdates.isCheckbox !== undefined) {
          dbUpdates.is_checkbox = safeUpdates.isCheckbox;
        }
        if (safeUpdates.completed !== undefined) {
          dbUpdates.completed = safeUpdates.completed;
          dbUpdates.completed_at = completedAt ?? null;
        }
        if (safeUpdates.parentId !== undefined) {
          dbUpdates.parent_id = safeUpdates.parentId;
        }
        if (typeof updates.projectId === "string") {
          dbUpdates.project_id = safeUpdates.projectId || null;
        }
        if (typeof updates.sourceId === "string") {
          dbUpdates.source_id = safeUpdates.sourceId || null;
        }
        if (hasScheduleUpdate) {
          dbUpdates.start_time = safeUpdates.startTime ?? null;
          dbUpdates.end_time = safeUpdates.endTime ?? null;
        }

        if (isTextOnlyUpdate && safeUpdates.text !== undefined) {
          debounced.schedule(id, safeUpdates.text);
          return true;
        }

        debounced.clear(id);

        const ok = await remoteAdapter.updateFields(id, userId, dbUpdates);
        if (!ok) {
          setNotesState(previousNotes);
          return false;
        }
      } else {
        localAdapter.save(date, nextNotes);
      }

      return true;
    },
    [
      userId,
      date,
      isRemote,
      setNotesState,
      markLocalMutation,
      debounced,
    ],
  );

  const addNote = useCallback(
    async (
      afterId?: string,
      isCheckbox = false,
      initial?: {
        id?: string;
        text?: string;
        completed?: boolean;
        completedAt?: string;
        parentId?: string;
        startTime?: string;
        endTime?: string;
        projectId?: string;
        sourceId?: string;
      },
    ) => {
      if (
        !isDayNotesReady({
          stateDate: notesDateRef.current,
          currentDate: dateRef.current,
        })
      ) {
        return null;
      }

      const previousNotes = notesRef.current;
      const afterNote = afterId
        ? previousNotes.find((note) => note.id === afterId)
        : undefined;
      const parentId = initial?.parentId ?? afterNote?.parentId;
      const newNote = sanitizeNoteBlock({
        id: initial?.id ?? generateId(),
        text: initial?.text ?? "",
        isCheckbox,
        completed: initial?.completed ?? false,
        completedAt: initial?.completedAt ?? (initial?.completed
          ? new Date().toISOString()
          : undefined),
        parentId,
        startTime: initial?.startTime,
        endTime: initial?.endTime,
        projectId: initial?.projectId,
        sourceId: initial?.sourceId,
      });

      let insertIndex = previousNotes.length;
      let nextNotes: NoteBlock[];

      const childInsertIndex = parentId
        ? resolveChildInsertIndex(previousNotes, parentId)
        : null;

      if (childInsertIndex !== null) {
        insertIndex = childInsertIndex;
        nextNotes = [
          ...previousNotes.slice(0, insertIndex),
          newNote,
          ...previousNotes.slice(insertIndex),
        ];
      } else if (afterId) {
        const foundIndex = previousNotes.findIndex((note) => note.id === afterId);
        insertIndex = foundIndex >= 0 ? foundIndex + 1 : previousNotes.length;
        nextNotes = [
          ...previousNotes.slice(0, insertIndex),
          newNote,
          ...previousNotes.slice(insertIndex),
        ];
      } else {
        nextNotes = [...previousNotes, newNote];
      }

      setNotesState(nextNotes);
      setFocusedNoteId(newNote.id);
      markLocalMutation();

      if (isRemote && userId) {
        const ok = await remoteAdapter.insertOne(newNote, insertIndex, userId, date);
        if (!ok) {
          notifyFeedback({
            level: "error",
            message: "Erro ao salvar nota.",
          });
          setNotesState(previousNotes);
          return null;
        }
        scheduleOrderUpdate(nextNotes, userId, date);
      } else {
        localAdapter.save(date, nextNotes);
      }

      return newNote.id;
    },
    [
      userId,
      date,
      isRemote,
      setNotesState,
      scheduleOrderUpdate,
      markLocalMutation,
      setFocusedNoteId,
      notifyFeedback,
    ],
  );

  const removeNote = useCallback(
    async (id: string) => {
      if (
        !isDayNotesReady({
          stateDate: notesDateRef.current,
          currentDate: dateRef.current,
        })
      ) {
        return false;
      }

      const previousNotes = notesRef.current;
      const index = previousNotes.findIndex((note) => note.id === id);
      if (index < 0) return false;

      const descendantIds = collectDescendantIds(previousNotes, id);
      debounced.clear(id);
      for (const childId of descendantIds) debounced.clear(childId);

      const idsToRemove = new Set([id, ...descendantIds]);
      const previousNote = index > 0 ? previousNotes[index - 1] : null;
      const nextNotes = previousNotes.filter((note) => !idsToRemove.has(note.id));
      if (previousNote) setFocusedNoteId(previousNote.id);
      setNotesState(nextNotes);
      markLocalMutation();

      if (isRemote && userId) {
        for (const childId of descendantIds) {
          await remoteAdapter.deleteOne(childId, userId);
        }
        const ok = await remoteAdapter.deleteOne(id, userId);
        if (!ok) {
          setNotesState(previousNotes);
          return false;
        }
        scheduleOrderUpdate(nextNotes, userId, date);
      } else {
        localAdapter.save(date, nextNotes);
      }

      return true;
    },
    [
      userId,
      date,
      isRemote,
      setNotesState,
      scheduleOrderUpdate,
      markLocalMutation,
      debounced,
      setFocusedNoteId,
    ],
  );

  const reorderNotes = useCallback(
    async (fromId: string, toId: string) => {
      if (
        !isDayNotesReady({
          stateDate: notesDateRef.current,
          currentDate: dateRef.current,
        })
      ) {
        return false;
      }

      const previousNotes = notesRef.current;
      const fromIndex = previousNotes.findIndex((note) => note.id === fromId);
      const toIndex = previousNotes.findIndex((note) => note.id === toId);
      if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) return false;

      const nextNotes = [...previousNotes];
      const [moved] = nextNotes.splice(fromIndex, 1);
      nextNotes.splice(toIndex, 0, moved);

      setNotesState(nextNotes);
      markLocalMutation();

      if (isRemote && userId) {
        const ok = await remoteAdapter.updateOrders(
          nextNotes.map((note, order) => ({ id: note.id, order })),
          userId,
          date,
        );
        if (!ok) {
          setNotesState(previousNotes);
          return false;
        }
      } else {
        localAdapter.save(date, nextNotes);
      }

      return true;
    },
    [userId, date, isRemote, setNotesState, markLocalMutation],
  );

  const indentNote = useCallback(
    async (id: string) => {
      if (
        !isDayNotesReady({
          stateDate: notesDateRef.current,
          currentDate: dateRef.current,
        })
      ) {
        return false;
      }

      const previousNotes = notesRef.current;
      const parentId = resolveIndentParent(previousNotes, id);
      if (!parentId) return false;

      const note = previousNotes.find((item) => item.id === id);
      if (!note) return false;

      const nextNotes = previousNotes.map((item) =>
        item.id === id ? { ...item, parentId } : item,
      );

      setNotesState(nextNotes);
      markLocalMutation();

      if (isRemote && userId) {
        const ok = await remoteAdapter.updateFields(id, userId, {
          parent_id: parentId,
        });
        if (!ok) {
          setNotesState(previousNotes);
          return false;
        }
      } else {
        localAdapter.save(date, nextNotes);
      }

      return true;
    },
    [userId, date, isRemote, setNotesState, markLocalMutation],
  );

  const outdentNote = useCallback(
    async (id: string) => {
      if (
        !isDayNotesReady({
          stateDate: notesDateRef.current,
          currentDate: dateRef.current,
        })
      ) {
        return false;
      }

      const previousNotes = notesRef.current;
      const note = previousNotes.find((item) => item.id === id);
      if (!note?.parentId) return false;

      const nextNotes = previousNotes.map((item) =>
        item.id === id ? { ...item, parentId: undefined } : item,
      );

      setNotesState(nextNotes);
      markLocalMutation();

      if (isRemote && userId) {
        const ok = await remoteAdapter.updateFields(id, userId, {
          parent_id: null,
        });
        if (!ok) {
          setNotesState(previousNotes);
          return false;
        }
      } else {
        localAdapter.save(date, nextNotes);
      }

      return true;
    },
    [userId, date, isRemote, setNotesState, markLocalMutation],
  );

  const toggleExpanded = useCallback((id: string) => {
    dispatch(notesActions.toggleExpanded(id));
  }, []);

  const addChildNote = useCallback(
    async (parentId: string) => {
      if (
        !isDayNotesReady({
          stateDate: notesDateRef.current,
          currentDate: dateRef.current,
        })
      ) {
        return null;
      }

      const previousNotes = notesRef.current;
      const parent = previousNotes.find((note) => note.id === parentId);
      // Só 1 nível: uma subtarefa não recebe subtarefas.
      if (!parent || parent.parentId) return null;

      const insertIndex = resolveChildInsertIndex(previousNotes, parentId);
      if (insertIndex === null) return null;

      // Se já tem filhas, só revela a lista (não cria outra).
      if (previousNotes.some((note) => note.parentId === parentId)) {
        dispatch(notesActions.expand(parentId));
        return null;
      }

      const newNote = sanitizeNoteBlock({
        id: generateId(),
        text: "",
        isCheckbox: true,
        completed: false,
        parentId,
        routineId: parent.routineId,
      });

      const nextNotes = [
        ...previousNotes.slice(0, insertIndex),
        newNote,
        ...previousNotes.slice(insertIndex),
      ];

      setNotesState(nextNotes);
      setFocusedNoteId(newNote.id);
      dispatch(notesActions.expand(parentId));
      markLocalMutation();

      if (isRemote && userId) {
        const ok = await remoteAdapter.insertOne(newNote, insertIndex, userId, date);
        if (!ok) {
          notifyFeedback({ level: "error", message: "Erro ao salvar subtarefa." });
          setNotesState(previousNotes);
          return null;
        }
        scheduleOrderUpdate(nextNotes, userId, date);
      } else {
        localAdapter.save(date, nextNotes);
      }

      return newNote.id;
    },
    [
      userId,
      date,
      isRemote,
      setNotesState,
      scheduleOrderUpdate,
      markLocalMutation,
      setFocusedNoteId,
      notifyFeedback,
    ],
  );

  const syncRoutineNotes = useCallback(async () => {
    const todayStr = formatDateForURL(new Date());

    // Rotinas só existem no dia corrente: nem o passado nem dias futuros são
    // reconciliados com o template atual.
    if (!isRoutineSyncDay({ currentDate: date, today: todayStr })) return;
    if (
      !isDayNotesReady({
        stateDate: notesDateRef.current,
        currentDate: dateRef.current,
      })
    ) {
      return;
    }

    const previousNotes = notesRef.current;
    const routineNotes = buildRoutineTemplatesForDateString(date);

    if (routineNotes.length === 0) return;

    const synced = syncRoutineNotesForDate(routineNotes, previousNotes);

    if (!synced.changed) return;

    setNotesState(synced.notes);
    markLocalMutation();

    if (isRemote && userId) {
      markLocalMutation();

      // Grava só o que mudou na reconciliação: notas novas entram por inteiro,
      // conteúdo alterado vira patch parcial (nunca `completed`) e posição vira
      // patch só de `order`. Upsert do dia inteiro zerava conclusões alheias.
      const plan = diffNotesForSync(previousNotes, synced.notes);

      if (plan.creates.length > 0) {
        await remoteAdapter.upsertManyAt(plan.creates, userId, date);
      }
      for (const update of plan.updates) {
        await remoteAdapter.updateContent(update.id, userId, update.fields);
      }
      if (plan.orderChanges.length > 0) {
        await remoteAdapter.updateOrders(plan.orderChanges, userId, date);
      }

      if (synced.removedIds.length > 0) {
        await Promise.all(
          synced.removedIds.map((noteId) =>
            remoteAdapter.deleteOne(noteId, userId),
          ),
        );
      }
      return;
    }

    localAdapter.save(date, synced.notes);
  }, [
    date,
    isRemote,
    userId,
    setNotesState,
    markLocalMutation,
    buildRoutineTemplatesForDateString,
  ]);

  // Criar ou editar uma rotina reflete no dia sem precisar reabrir: o template
  // mudou, então reconciliamos a ocorrência do dia corrente na hora.
  const routinesSignatureRef = useRef(routinesSignature);
  useEffect(() => {
    if (routinesSignatureRef.current === routinesSignature) return;
    routinesSignatureRef.current = routinesSignature;
    void syncRoutineNotes();
  }, [routinesSignature, syncRoutineNotes]);

  const value = useMemo<NotesContextValue>(
    () => ({
      notes,
      focusedNoteId,
      isLoaded,
      expandedNoteIds,
      setNotes: (nextOrUpdater) => {
        setNotesIfReady(nextOrUpdater);
      },
      setFocusedNoteId,
      filterNotes: (searchQuery: string) =>
        sortImportantFirst(filterByText(notes, searchQuery)),
      reorderNotes,
      getProgress: () => {
        const progress = computeDayProgress(notes);
        return {
          completedCount: progress.completedCount,
          totalCheckboxes: progress.totalCheckboxes,
        };
      },
      updateNote,
      addNote,
      removeNote,
      indentNote,
      outdentNote,
      toggleExpanded,
      addChildNote,
      syncRoutineNotes,
    }),
    [
      notes,
      focusedNoteId,
      isLoaded,
      expandedNoteIds,
      setNotesIfReady,
      setFocusedNoteId,
      updateNote,
      addNote,
      removeNote,
      indentNote,
      outdentNote,
      toggleExpanded,
      addChildNote,
      syncRoutineNotes,
      reorderNotes,
    ],
  );

  return <NotesContext.Provider value={value}>{children}</NotesContext.Provider>;
}

export function useNotesContext() {
  const context = useContext(NotesContext);
  if (!context) {
    throw new Error("useNotes must be used within a NotesProvider");
  }
  return context;
}
