interface MoonModeToggleProps {
  isLunar: boolean;
  onToggle: () => void;
}

export function MoonModeToggle({ isLunar, onToggle }: MoonModeToggleProps) {
  return (
    <button
      type="button"
      className={`moon-mode-toggle ${isLunar ? "active" : ""}`}
      onClick={onToggle}
      aria-pressed={isLunar}
      aria-label={isLunar ? "Desativar modo lunar" : "Ativar modo lunar"}
      title={isLunar ? "Modo lunar" : "Modo clássico"}
    >
      <span className="moon-mode-toggle-emoji" aria-hidden>
        🌙
      </span>
    </button>
  );
}
