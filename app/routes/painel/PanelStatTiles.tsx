import type { PanelToday } from "./panelViewModel";

interface PanelStatTilesProps {
  today: PanelToday;
  notesLoaded: boolean;
  backlogLoaded: boolean;
}

interface TileProps {
  /** `null` mostra "—": carregando ou sem denominador. */
  value: string | null;
  label: string;
  hint?: string;
  count?: { done: number; total: number } | null;
}

function Tile({ value, label, hint, count }: TileProps) {
  const percentage =
    count && count.total > 0 ? Math.round((count.done / count.total) * 100) : null;

  return (
    <div className="panel-tile">
      <span className="panel-tile-value">{value ?? "—"}</span>
      <span className="panel-tile-label">{label}</span>
      {percentage !== null && count && (
        <span
          className="panel-tile-progress"
          role="progressbar"
          aria-label={`${label}: ${count.done} de ${count.total}`}
          aria-valuemin={0}
          aria-valuemax={count.total}
          aria-valuenow={count.done}
        >
          <span className="panel-tile-track">
            <span
              className="panel-tile-fill"
              style={{ width: `${percentage}%` }}
            />
          </span>
        </span>
      )}
      {hint && <span className="panel-tile-hint">{hint}</span>}
    </div>
  );
}

/**
 * Três números do agora. Sem dados carregados o valor é "—": nunca mostrar
 * "0/0" antes do primeiro fetch como se o dia estivesse vazio, e nunca um
 * total com denominador zero.
 */
export function PanelStatTiles({
  today,
  notesLoaded,
  backlogLoaded,
}: PanelStatTilesProps) {
  const dayTotal = notesLoaded ? today.day.totalCheckboxes : null;
  const routineTotal = notesLoaded ? today.routines.totalCheckboxes : null;

  return (
    <div className="panel-tiles">
      <Tile
        value={
          dayTotal === null
            ? null
            : dayTotal === 0
              ? "—"
              : `${today.day.completedCount}/${dayTotal}`
        }
        label="Tarefas"
        hint={dayTotal === 0 ? "Nenhuma tarefa hoje" : undefined}
        count={
          dayTotal ? { done: today.day.completedCount, total: dayTotal } : null
        }
      />
      <Tile
        value={
          routineTotal === null
            ? null
            : routineTotal === 0
              ? "—"
              : `${today.routines.completedCount}/${routineTotal}`
        }
        label="Rotinas"
        hint={routineTotal === 0 ? "Nenhuma rotina hoje" : undefined}
        count={
          routineTotal
            ? { done: today.routines.completedCount, total: routineTotal }
            : null
        }
      />
      <Tile
        value={backlogLoaded ? `${today.backlogOpen}` : null}
        label="Pendências"
        hint={
          !backlogLoaded
            ? undefined
            : today.backlogTotal > 0
              ? `abertas de ${today.backlogTotal}`
              : "nenhuma pendência"
        }
      />
    </div>
  );
}
