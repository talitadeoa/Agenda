import type {
  FarolAmplitude,
  FarolBrilho,
  FarolPrefs,
  FarolRitmo,
} from "@shared/types";

export const FAROL_PREFS_STORAGE_KEY = "Agenda_farol_prefs";

export const FAROL_OPTIONS = {
  ritmo: ["lento", "normal", "rapido"] as const,
  amplitude: ["baixa", "media", "alta"] as const,
  brilho: ["suave", "normal", "intenso"] as const,
};

export const DEFAULT_FAROL_PREFS: FarolPrefs = {
  ritmo: "normal",
  amplitude: "media",
  brilho: "normal",
  motivo: "",
  updatedAt: null,
};

function pickOption<T extends string>(
  value: unknown,
  options: readonly T[],
  fallback: T,
): T {
  return typeof value === "string" && (options as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

/** Normaliza o JSON vindo do banco/localStorage sem confiar no conteúdo. */
export function parseFarolPrefs(raw: unknown): FarolPrefs {
  let value: unknown = raw;
  if (typeof value === "string") {
    if (!value.trim()) return { ...DEFAULT_FAROL_PREFS };
    try {
      value = JSON.parse(value);
    } catch {
      return { ...DEFAULT_FAROL_PREFS };
    }
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ...DEFAULT_FAROL_PREFS };
  }
  const record = value as Record<string, unknown>;
  const motivo =
    typeof record.motivo === "string"
      ? record.motivo.trim().slice(0, 280)
      : DEFAULT_FAROL_PREFS.motivo;
  const updatedAt =
    typeof record.updatedAt === "string" && record.updatedAt.trim()
      ? record.updatedAt
      : null;

  return {
    ritmo: pickOption(record.ritmo, FAROL_OPTIONS.ritmo, DEFAULT_FAROL_PREFS.ritmo),
    amplitude: pickOption(
      record.amplitude,
      FAROL_OPTIONS.amplitude,
      DEFAULT_FAROL_PREFS.amplitude,
    ),
    brilho: pickOption(record.brilho, FAROL_OPTIONS.brilho, DEFAULT_FAROL_PREFS.brilho),
    motivo,
    updatedAt,
  };
}

const RITMO_FACTOR: Record<FarolRitmo, number> = {
  lento: 1.45,
  normal: 1,
  rapido: 0.68,
};

const AMPLITUDE_FACTOR: Record<FarolAmplitude, number> = {
  baixa: 0.55,
  media: 1,
  alta: 1.5,
};

const BRILHO_FACTOR: Record<FarolBrilho, number> = {
  suave: 0.6,
  normal: 1,
  intenso: 1.65,
};

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function seconds(base: number, factor: number): string {
  return `${round(base * factor)}s`;
}

export function isSameFarolPrefs(a: FarolPrefs, b: FarolPrefs): boolean {
  return (
    a.ritmo === b.ritmo &&
    a.amplitude === b.amplitude &&
    a.brilho === b.brilho &&
    a.motivo === b.motivo &&
    a.updatedAt === b.updatedAt
  );
}

/**
 * Converte as preferências do farol em variáveis CSS consumidas pelos
 * keyframes em `app/styles/painel.css`. Os valores padrão reproduzem
 * exatamente a animação original (7.2s, 4deg, brilho 1x).
 */
export function resolveFarolVisual(
  prefs: Pick<FarolPrefs, "ritmo" | "amplitude" | "brilho">,
): Record<string, string> {
  const ritmo = RITMO_FACTOR[prefs.ritmo] ?? 1;
  const amp = AMPLITUDE_FACTOR[prefs.amplitude] ?? 1;
  const brilho = BRILHO_FACTOR[prefs.brilho] ?? 1;
  const angle = round(4 * amp);
  const angleMid = round(1.5 * amp);

  return {
    "--panel-beacon-sweep-duration": seconds(7.2, ritmo),
    "--panel-beacon-pulse-duration": seconds(7.2, ritmo),
    "--panel-beacon-glow-duration": seconds(7.2, ritmo),
    "--panel-beacon-reflection-a-duration": seconds(3.6, ritmo),
    "--panel-beacon-reflection-b-duration": seconds(2.9, ritmo),
    "--panel-beacon-reflection-c-duration": seconds(4.1, ritmo),
    "--panel-beacon-sweep-angle": `${angle}deg`,
    "--panel-beacon-sweep-angle-mid": `${angleMid}deg`,
    "--panel-beacon-sweep-angle-neg": `${round(-angle)}deg`,
    "--panel-beacon-sweep-angle-neg-mid": `${round(-angleMid)}deg`,
    "--panel-beacon-sweep-expand": String(round(1 + 0.16 * amp)),
    "--panel-beacon-sweep-mid": String(round(1 - 0.32 * amp)),
    "--panel-beacon-sweep-collapse": String(Math.max(0.04, round(1 - 0.82 * amp))),
    "--panel-beacon-sweep-return": String(round(0.64 * amp)),
    "--panel-beacon-pulse-min": String(round(1 - 0.12 * amp)),
    "--panel-beacon-pulse-max": String(round(1 + 0.08 * amp)),
    "--panel-beacon-glow-min": String(round(1 - 0.14 * amp)),
    "--panel-beacon-glow-max": String(round(1 + 0.12 * amp)),
    "--panel-beacon-reflection-min": String(round(1 - 0.28 * amp)),
    "--panel-beacon-reflection-max": String(round(1 + 0.12 * amp)),
    "--panel-beacon-intensity": String(brilho),
  };
}
