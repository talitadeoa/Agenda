import { useCallback, useEffect, useRef, useState } from "react";
import { useDayMood } from "@features/dayMood";
import { useFeatureRuntime } from "@features/providers/FeatureRuntime";
import {
  DAY_MOOD_EMPTY_EMOJI,
  DAY_MOOD_NOTE_MAX_LENGTH,
} from "@shared/constants/emojiUsage";
import { EmojiPicker } from "~/components/EmojiPicker";
import { PanelSection } from "./PanelSection";
import type { PanelMood as PanelMoodData } from "./panelViewModel";

interface PanelMoodProps {
  mood: PanelMoodData;
  loaded: boolean;
  dateStr: string;
}

export function PanelMood({ mood, loaded, dateStr }: PanelMoodProps) {
  const { recentEmojis, saveDayMood } = useDayMood();
  const { notifyFeedback } = useFeatureRuntime();
  const [emoji, setEmoji] = useState(mood.todayEmoji ?? "");
  const [note, setNote] = useState(mood.todayNote);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [noteEditing, setNoteEditing] = useState(false);
  const [pendingSaves, setPendingSaves] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const noteInputRef = useRef<HTMLTextAreaElement>(null);
  const cancelNoteEditRef = useRef(false);
  const moodRef = useRef(mood);
  const saveChainRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    moodRef.current = mood;
  }, [mood]);

  useEffect(() => {
    setEmoji(mood.todayEmoji ?? "");
  }, [mood.todayEmoji]);

  useEffect(() => {
    if (!noteEditing) setNote(mood.todayNote);
  }, [mood.todayNote, noteEditing]);

  useEffect(() => {
    setPickerOpen(false);
    setNoteEditing(false);
    setEmoji(moodRef.current.todayEmoji ?? "");
    setNote(moodRef.current.todayNote);
  }, [dateStr]);

  useEffect(() => {
    if (!pickerOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (rootRef.current?.contains(event.target as Node)) return;
      setPickerOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown, true);
    return () =>
      document.removeEventListener("pointerdown", handlePointerDown, true);
  }, [pickerOpen]);

  useEffect(() => {
    if (!pickerOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPickerOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [pickerOpen]);

  useEffect(() => {
    if (!noteEditing) return;
    const input = noteInputRef.current;
    if (!input) return;
    input.focus();
    const length = input.value.length;
    input.setSelectionRange(length, length);
  }, [noteEditing]);

  const queueSave = useCallback(
    (nextEmoji: string, nextNote: string) => {
      setPendingSaves((count) => count + 1);
      saveChainRef.current = saveChainRef.current
        .then(async () => {
          const ok = await saveDayMood({
            date: dateStr,
            emoji: nextEmoji,
            note: nextNote,
          });
          if (ok) return;
          setEmoji(moodRef.current.todayEmoji ?? "");
          setNote(moodRef.current.todayNote);
          notifyFeedback({
            level: "error",
            message: "Erro ao salvar o humor do dia.",
          });
        })
        .catch(() => {
          setEmoji(moodRef.current.todayEmoji ?? "");
          setNote(moodRef.current.todayNote);
          notifyFeedback({
            level: "error",
            message: "Erro ao salvar o humor do dia.",
          });
        })
        .finally(() => {
          setPendingSaves((count) => Math.max(0, count - 1));
        });
    },
    [dateStr, notifyFeedback, saveDayMood],
  );

  const handleSelectEmoji = (nextEmoji: string) => {
    if (!loaded) return;
    const nextNote = noteEditing ? note.trim() : note;
    setEmoji(nextEmoji);
    setPickerOpen(false);
    if (noteEditing) {
      setNote(nextNote);
      setNoteEditing(false);
    }
    if (
      nextEmoji === (moodRef.current.todayEmoji ?? "") &&
      nextNote === moodRef.current.todayNote
    ) {
      return;
    }
    queueSave(nextEmoji, nextNote);
  };

  const handleClearEmoji = () => {
    if (!loaded) return;
    setEmoji("");
    setPickerOpen(false);
    const nextNote = noteEditing ? note.trim() : note;
    if (noteEditing) {
      setNote(nextNote);
      setNoteEditing(false);
    }
    if (!moodRef.current.todayEmoji && !moodRef.current.todayNote) return;
    queueSave("", nextNote);
  };

  const startNoteEditing = () => {
    if (!loaded) return;
    cancelNoteEditRef.current = false;
    setNote(mood.todayNote);
    setNoteEditing(true);
  };

  const commitNote = () => {
    if (!noteEditing) return;
    if (cancelNoteEditRef.current) {
      cancelNoteEditRef.current = false;
      return;
    }
    setNoteEditing(false);
    const nextNote = note.trim();
    setNote(nextNote);
    if (
      nextNote === moodRef.current.todayNote &&
      emoji === (moodRef.current.todayEmoji ?? "")
    ) {
      return;
    }
    queueSave(emoji, nextNote);
  };

  return (
    <PanelSection
      title="Humor"
      meta={pendingSaves > 0 ? "Salvando…" : undefined}
      className="panel-card panel-mood-section"
    >
      <div className="panel-mood" ref={rootRef}>
        <div className="panel-mood-main">
          <button
            type="button"
            className="panel-mood-emoji-button"
            data-empty={emoji ? "false" : "true"}
            disabled={!loaded}
            onClick={() => {
              if (!loaded) return;
              setPickerOpen((open) => !open);
            }}
            aria-expanded={pickerOpen}
            aria-label={
              emoji ? "Editar emoji do humor" : "Escolher emoji do humor"
            }
            title="Clique para escolher o humor de hoje"
          >
            <span className="panel-mood-emoji" aria-hidden="true">
              {emoji || DAY_MOOD_EMPTY_EMOJI}
            </span>
          </button>

          <div className="panel-mood-copy">
            {!loaded ? (
              <span className="panel-mood-note">Carregando humor…</span>
            ) : noteEditing ? (
              <textarea
                ref={noteInputRef}
                className="panel-mood-note-input"
                value={note}
                maxLength={DAY_MOOD_NOTE_MAX_LENGTH}
                rows={2}
                placeholder="Como foi o dia?"
                aria-label="Nota do humor do dia"
                onChange={(event) => setNote(event.target.value)}
                onBlur={commitNote}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    event.currentTarget.blur();
                  } else if (event.key === "Escape") {
                    event.preventDefault();
                    cancelNoteEditRef.current = true;
                    setNote(moodRef.current.todayNote);
                    setNoteEditing(false);
                  }
                }}
              />
            ) : (
              <button
                type="button"
                className="panel-mood-note-button"
                data-empty={mood.todayNote ? "false" : "true"}
                onClick={startNoteEditing}
                title="Clique para editar a nota do dia"
              >
                {mood.todayNote || "Como foi o dia?"}
              </button>
            )}
            {loaded &&
              !noteEditing &&
              mood.recentNote &&
              mood.recentNote !== mood.todayNote && (
                <span className="panel-mood-extra">
                  Última nota: {mood.recentNote}
                </span>
              )}
          </div>
        </div>

        {pickerOpen && (
          <div
            className="panel-mood-picker"
            role="dialog"
            aria-label="Escolher emoji do humor"
          >
            <div className="panel-mood-picker-head">
              <span className="panel-mood-picker-title">Humor de hoje</span>
              {emoji && (
                <button
                  type="button"
                  className="panel-text-btn"
                  onClick={handleClearEmoji}
                >
                  Remover emoji
                </button>
              )}
            </div>
            <div className="panel-mood-picker-body">
              <EmojiPicker
                selectedEmoji={emoji}
                onSelect={handleSelectEmoji}
                recentEmojis={recentEmojis}
              />
            </div>
          </div>
        )}
      </div>
    </PanelSection>
  );
}
