import type { MoonPhase } from "@shared/types";

interface LunarPhaseSelectorProps {
  selectedPhase?: MoonPhase;
  onSelectPhase: (phase: MoonPhase) => void;
}

const MOON_PHASES: Array<{
  phase: MoonPhase;
  label: string;
  emoji: string;
  description: string;
}> = [
  {
    phase: "new",
    label: "Lua Nova",
    emoji: "🌑",
    description: "Novo começo",
  },
  {
    phase: "first-quarter",
    label: "Quarto Crescente",
    emoji: "🌓",
    description: "Ação",
  },
  {
    phase: "full",
    label: "Lua Cheia",
    emoji: "🌕",
    description: "Culminação",
  },
  {
    phase: "last-quarter",
    label: "Quarto Minguante",
    emoji: "🌗",
    description: "Encerramento",
  },
];

export function LunarPhaseSelector({
  selectedPhase,
  onSelectPhase,
}: LunarPhaseSelectorProps) {
  return (
    <div className="lunar-phase-selector space-y-3">
      <label className="block text-sm font-medium text-theme-text-primary">
        Selecione a Fase da Lua:
      </label>
      <div className="lunar-phases-grid grid grid-cols-2 gap-2">
        {MOON_PHASES.map(({ phase, label, emoji, description }) => (
          <button
            key={phase}
            type="button"
            onClick={() => onSelectPhase(phase)}
            className={`lunar-phase-btn flex flex-col items-center justify-center gap-1 p-3 rounded-lg transition-all border-2 ${
              selectedPhase === phase
                ? "border-theme-accent-primary bg-theme-accent-primary/10"
                : "border-theme-surface-muted bg-theme-surface-muted hover:border-theme-accent-primary/50"
            }`}
            title={`${label}: ${description}`}
          >
            <span className="text-2xl">{emoji}</span>
            <span className="text-xs font-semibold text-theme-text-primary text-center line-clamp-2">
              {label}
            </span>
          </button>
        ))}
      </div>
      {selectedPhase && (
        <div className="lunar-phase-selected text-xs text-theme-text-muted bg-theme-surface-muted rounded px-3 py-2">
          Fase selecionada:{" "}
          <span className="font-semibold">
            {MOON_PHASES.find((p) => p.phase === selectedPhase)?.label}
          </span>
        </div>
      )}
    </div>
  );
}
