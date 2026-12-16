import { PanelSection } from "./PanelSection";
import type { PanelMood as PanelMoodData } from "./panelViewModel";

interface PanelMoodProps {
  mood: PanelMoodData;
  loaded: boolean;
  meta: string;
}

export function PanelMood({ mood, loaded, meta }: PanelMoodProps) {
  return (
    <PanelSection title="Humor" meta={meta} className="panel-card panel-mood-section">
      <div className="panel-mood">
        <span className="panel-mood-emoji" aria-hidden="true">
          {mood.todayEmoji ?? "🫥"}
        </span>
        <div className="panel-mood-copy">
          <span className="panel-mood-note">
            {!loaded
              ? "Carregando humor…"
              : mood.todayNote || "Sem nota no humor de hoje."}
          </span>
          {loaded &&
            mood.recentNote &&
            mood.recentNote !== mood.todayNote && (
              <span className="panel-mood-extra">
                Última nota: {mood.recentNote}
              </span>
            )}
        </div>
      </div>
    </PanelSection>
  );
}
