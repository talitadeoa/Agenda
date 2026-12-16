import { useEffect, useState } from "react";
import { useDayMood } from "@features/dayMood";
import { useFeatureRuntime } from "@features/providers/FeatureRuntime";
import { DAY_MOOD_NOTE_MAX_LENGTH } from "@shared/constants/emojiUsage";
import { EmojiPicker } from "~/components/EmojiPicker";
import { PanelSection } from "./PanelSection";
import type { PanelMood as PanelMoodData } from "./panelViewModel";

interface PanelMoodProps {
  mood: PanelMoodData;
  loaded: boolean;
  meta: string;
  dateStr: string;
}

export function PanelMood({ mood, loaded, meta, dateStr }: PanelMoodProps) {
  const { recentEmojis, saveDayMood } = useDayMood();
  const { notifyFeedback } = useFeatureRuntime();
  const [editing, setEditing] = useState(false);
  const [emoji, setEmoji] = useState(mood.todayEmoji ?? "");
  const [note, setNote] = useState(mood.todayNote);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!editing) {
      setEmoji(mood.todayEmoji ?? "");
      setNote(mood.todayNote);
    }
  }, [editing, mood.todayEmoji, mood.todayNote]);

  useEffect(() => {
    if (!editing) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setEditing(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [editing]);

  const startEditing = () => {
    setEmoji(mood.todayEmoji ?? "");
    setNote(mood.todayNote);
    setEditing(true);
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    const ok = await saveDayMood({ date: dateStr, emoji, note });
    setSaving(false);
    if (!ok) {
      notifyFeedback({
        level: "error",
        message: "Erro ao salvar o humor do dia.",
      });
      return;
    }
    notifyFeedback({
      level: "success",
      message: emoji ? "Humor do dia atualizado." : "Humor do dia removido.",
    });
    setEditing(false);
  };

  return (
    <PanelSection
      title="Humor"
      meta={meta}
      className="panel-card panel-mood-section"
      action={
        loaded && !editing ? (
          <button
            type="button"
            className="panel-text-btn"
            onClick={startEditing}
          >
            Editar
          </button>
        ) : undefined
      }
    >
      {editing ? (
        <div className="panel-mood-editor">
          <div className="panel-mood-editor-preview" aria-live="polite">
            <span className="panel-mood-emoji" aria-hidden="true">
              {emoji || "🫥"}
            </span>
            <span className="panel-mood-editor-hint">
              Escolha o humor de hoje
            </span>
          </div>
          <div className="panel-mood-editor-picker">
            <EmojiPicker
              selectedEmoji={emoji}
              onSelect={setEmoji}
              recentEmojis={recentEmojis}
            />
          </div>
          <textarea
            className="input panel-mood-editor-note"
            value={note}
            maxLength={DAY_MOOD_NOTE_MAX_LENGTH}
            rows={2}
            placeholder="Nota do dia (opcional)"
            aria-label="Nota do humor do dia"
            onChange={(event) => setNote(event.target.value)}
          />
          <div className="panel-mood-editor-actions">
            {(emoji || note.trim()) && (
              <button
                type="button"
                className="panel-text-btn"
                disabled={saving}
                onClick={() => {
                  setEmoji("");
                  setNote("");
                }}
              >
                Limpar
              </button>
            )}
            <button
              type="button"
              className="panel-text-btn"
              disabled={saving}
              onClick={() => setEditing(false)}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="panel-add-btn"
              disabled={saving}
              onClick={() => void handleSave()}
            >
              {saving ? "Salvando…" : "Salvar"}
            </button>
          </div>
        </div>
      ) : (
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
      )}
    </PanelSection>
  );
}
