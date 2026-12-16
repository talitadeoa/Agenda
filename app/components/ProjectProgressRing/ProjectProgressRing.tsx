interface ProjectProgressRingProps {
  /** Fração concluída (0..1) ou `null` quando não há tarefas. */
  ratio: number | null;
  completed: number;
  total: number;
  size?: 16 | 18 | 22 | 24;
  className?: string;
}

/**
 * Anel de progresso do projeto: trilha na cor de borda, arco no acento do tema.
 * Projeto sem tarefas mostra só a trilha — nunca anel cheio de graça.
 */
export function ProjectProgressRing({
  ratio,
  completed,
  total,
  size = 16,
  className,
}: ProjectProgressRingProps) {
  const strokeWidth = size >= 22 ? 2.5 : 2;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const filled = ratio === null ? 0 : Math.max(0, Math.min(1, ratio));
  const dashOffset = circumference * (1 - filled);
  const label = ratio === null ? "Sem tarefas" : `${completed} de ${total} tarefas`;

  return (
    <svg
      className={["project-progress-ring", className].filter(Boolean).join(" ")}
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={label}
      data-empty={ratio === null ? "true" : undefined}
    >
      <circle
        className="project-progress-ring-track"
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        strokeWidth={strokeWidth}
      />
      {filled > 0 && (
        <circle
          className="project-progress-ring-fill"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      )}
    </svg>
  );
}
