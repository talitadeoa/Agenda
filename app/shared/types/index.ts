// Theme Types
export type ThemeName =
  | "golden-hour"
  | "paper"
  | "crystal"
  | "dracula-light"
  | "obsidian-forge"
  | "catppuccin"
  | "midnight"
  | "dracula-night";
export type ThemeTone = "light" | "dark";

export type CheckboxStyle = "minimal" | "rounded" | "bold";

export interface ThemePrefs {
  lightTheme: ThemeName | null;
  darkTheme: ThemeName | null;
  updatedAt: string | null;
}

export type FarolRitmo = "lento" | "normal" | "rapido";
export type FarolAmplitude = "baixa" | "media" | "alta";
export type FarolBrilho = "suave" | "normal" | "intenso";

/** Preferências do farol do painel, ajustáveis pela Muse via MCP. */
export interface FarolPrefs {
  ritmo: FarolRitmo;
  amplitude: FarolAmplitude;
  brilho: FarolBrilho;
  motivo: string;
  updatedAt: string | null;
}

export interface ThemeOption {
  id: ThemeName;
  label: string;
  description: string;
  tone: ThemeTone;
  swatch: string[];
}

export interface CheckboxStyleOption {
  id: CheckboxStyle;
  label: string;
  description: string;
  preview: "minimal" | "rounded" | "bold";
}

// Note and Task Types
export interface NoteBlock {
  id: string;
  text: string;
  isCheckbox: boolean;
  completed: boolean;
  completedAt?: string;
  routineId?: string;
  parentId?: string;
  /** Horário de início do bloco ("HH:MM", 24h). Ausente = nota sem horário. */
  startTime?: string;
  /** Horário de término do bloco ("HH:MM", 24h). */
  endTime?: string;
  /** Projeto dono da nota. Ausente = nota solta. */
  projectId?: string;
  /** Id do item do backlog que originou a nota. */
  sourceId?: string;
}

export interface BacklogSubtask {
  id: string;
  text: string;
  completed: boolean;
  completedAt?: string;
}

export interface BacklogItem {
  id: string;
  text: string;
  completed: boolean;
  completedAt?: string;
  subtasks?: BacklogSubtask[];
  /** Projeto dono da tarefa. Ausente = pendência solta. */
  projectId?: string;
  /** Seção do projeto onde a tarefa aparece ("Em breve", "Esta semana"...). */
  section?: string;
  /** Ordem manual dentro do projeto; ausente = ordem de chegada. */
  order?: number;
}

// Day Mood Types
/** Registro atual do dia: humor escolhido pelo usuário + nota opcional. */
export interface DayMood {
  id: string;
  date: string;
  emoji: string;
  note: string;
  /** Última alteração do registro (ISO 8601). */
  updatedAt: string;
}

/** Histórico imutável: um evento por humor registrado, com data/horário. */
export interface DayMoodHistoryEntry {
  id: string;
  date: string;
  emoji: string;
  /** Nota vigente no momento do registro (pode ser vazia). */
  note: string;
  selectedAt: string;
}

// Routine Types
export type MoonPhase =
  | "new"
  | "waxing-crescent"
  | "first-quarter"
  | "waxing-gibbous"
  | "full"
  | "waning-gibbous"
  | "last-quarter"
  | "waning-crescent";

export interface RoutineSubtask {
  id: string;
  text: string;
}

/** Horário próprio de um dia da semana (0 = domingo … 6 = sábado). */
export interface RoutineWeekdayTime {
  startTime: string;
  endTime?: string;
}

export interface Routine {
  id: string;
  text: string;
  type: "daily" | "weekly" | "biweekly" | "monthly" | "lunar";
  days?: number[];
  weekInterval?: number;
  monthlyDay?: number;
  monthDays?: number[];
  lastDayOfMonth?: boolean;
  moonPhase?: MoonPhase;
  startDate?: string;
  /**
   * Horário do bloco da rotina ("HH:MM", 24h). Ausente = rotina sem horário:
   * a ocorrência nasce na régua "Sem horário" do Time blocking e pode ser
   * agendada depois, dia a dia.
   */
  startTime?: string;
  /** Horário de término do bloco da rotina ("HH:MM", 24h). */
  endTime?: string;
  /**
   * Horário próprio por dia da semana, sobrepondo `startTime`/`endTime`. Ausente
   * para um dia = aquele dia usa o horário padrão da rotina. Só faz sentido em
   * rotinas com `days` (semanal/quinzenal/diária).
   */
  weekdayTimes?: Record<number, RoutineWeekdayTime>;
  subtasks?: RoutineSubtask[];
  /**
   * Projeto dono da rotina. A rotina continua recorrente e nasce no dia
   * normalmente; o projeto apenas a organiza (não entra no progresso).
   */
  projectId?: string;
  order?: number;
  /**
   * Rotina pausada: continua salva e editável, mas não gera novas ocorrências
   * nem aparece no dia, no Time blocking ou nos lembretes. Retomar volta a
   * valer na próxima ocorrência.
   */
  paused?: boolean;
}

// Page Types
export interface Page {
  id: string;
  title: string;
  content: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
  user_id?: string;
}

// Project Types
/** Índice de cor de área do projeto (0..5), derivado dos tokens de acento. */
export type ProjectColorIndex = 0 | 1 | 2 | 3 | 4 | 5;

/**
 * Um projeto é uma coleção de tarefas com um objetivo. As tarefas são itens do
 * backlog (`backlog.projectId`): nascem no projeto e entram no dia pelo fluxo
 * existente de "mover para notas", então não existe segunda lista de tarefas.
 */
export interface Project {
  id: string;
  name: string;
  /** Nota livre do projeto (objetivo, contexto). */
  description: string;
  /** Área do projeto (agrupamento da lista lateral). Vazio = "Projetos". */
  area: string;
  /** Cor de apoio da área, usada no anel de progresso e no cabeçalho. */
  color: ProjectColorIndex;
  /** Link http(s) de uma imagem de capa; vazio usa a capa gerada pela cor. */
  imageUrl: string;
  /** Arquivado: sai das listas ativas sem apagar as tarefas. */
  archived: boolean;
  order?: number;
  createdAt: string;
  updatedAt: string;
  user_id?: string;
}

// Lunar Data Types
export interface LunarDayInfo {
  date: string;
  phase?: string | null;
  illumination?: number | null;
  sign?: string | null;
  signSymbol?: string | null;
  signName?: string | null;
  phaseLabel?: string | null;
  phaseFraction?: number | null;
  moonrise?: string | null;
  moonset?: string | null;
  emoji?: string;
  waxing?: boolean;
  seasonEvent?: SeasonEvent | null;
  error?: boolean;
}

export type SeasonEventKey =
  | "march-equinox"
  | "june-solstice"
  | "september-equinox"
  | "december-solstice";

/** Solstício ou equinócio, datado pelo calendário de Natal (RN). */
export interface SeasonEvent {
  key: SeasonEventKey;
  kind: "equinox" | "solstice";
  label: string;
  season: string;
  emoji: string;
  /** Horário local (pt-BR, 24h) do evento astronômico. */
  time: string;
}

export type MoonStage =
  | "new"
  | "waxing-crescent"
  | "first-quarter"
  | "waxing-gibbous"
  | "full"
  | "waning-gibbous"
  | "last-quarter"
  | "waning-crescent";

export type MainMoonPhase = "nova" | "crescente" | "cheia" | "minguante";

export interface LunationEvent {
  date: string;
  stage: "new" | "full";
  signSymbol: string | null;
  signName: string | null;
  emoji: string;
}

// UI Settings Types
export type PrimaryView = "notes" | "calendar";
export type CalendarViewRange = "month" | "week";
export type AgendaTab = "calendar" | "pages" | "projects";
