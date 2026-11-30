import type { NoteBlock } from "@shared/types";

/** Referência estável para "nada a exibir", evita re-render por identidade. */
const EMPTY_NOTES: NoteBlock[] = [];

interface ResolveVisibleDayNotesParams {
  /** Dia a que as notas do estado pertencem (null = nenhum dia carregado ainda). */
  stateDate: string | null;
  stateNotes: NoteBlock[];
  /** Dia selecionado agora. */
  currentDate: string;
  /** Notas em cache para o dia selecionado, se já visitado nesta sessão. */
  cachedNotes?: NoteBlock[];
}

/**
 * Decide quais notas podem ser renderizadas como "do dia selecionado".
 *
 * Durante a troca de dia o store ainda guarda as notas do dia anterior; sem
 * esse filtro a UI mostra as notas antigas no dia novo até o fetch terminar
 * (a "piscada"). Aqui o dia anterior nunca vaza: ou usamos o cache do dia
 * novo, ou devolvemos vazio enquanto ele carrega.
 */
export function resolveVisibleDayNotes({
  stateDate,
  stateNotes,
  currentDate,
  cachedNotes,
}: ResolveVisibleDayNotesParams): NoteBlock[] {
  if (stateDate === currentDate) return stateNotes;
  return cachedNotes ?? EMPTY_NOTES;
}

interface ResolveDayNotesLoadedParams {
  stateDate: string | null;
  isLoaded: boolean;
  currentDate: string;
  hasCachedNotes: boolean;
}

/**
 * `true` quando as notas exibidas já correspondem ao dia selecionado.
 *
 * Estado de outro dia só é considerado carregado se houver cache do dia novo,
 * porque é esse cache que está sendo renderizado.
 */
export function resolveDayNotesLoaded({
  stateDate,
  isLoaded,
  currentDate,
  hasCachedNotes,
}: ResolveDayNotesLoadedParams): boolean {
  if (stateDate !== currentDate) return hasCachedNotes;
  return isLoaded;
}

interface IsDayNotesReadyParams {
  stateDate: string | null;
  currentDate: string;
}

/**
 * `true` quando o estado do store pertence ao dia selecionado, ou seja, quando
 * é seguro editar/adicionar/remover notas (as escritas usam o dia selecionado).
 */
export function isDayNotesReady({
  stateDate,
  currentDate,
}: IsDayNotesReadyParams): boolean {
  return stateDate === currentDate;
}
