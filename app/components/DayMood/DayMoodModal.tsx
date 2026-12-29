import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useDayMood } from "@features/dayMood";
import {
  DAY_MOOD_EMPTY_EMOJI,
  DAY_MOOD_NOTE_MAX_LENGTH,
  EMOJI_RECENTS_LIMIT,
} from "@shared/constants/emojiUsage";
import { formatDateForURL, formatHistoryTimestamp } from "@shared/utils/dateUtils";
import { useFeatureRuntime } from "@features/providers/FeatureRuntime";
import { UIButton } from "@shared/ui";
import { EmojiPicker } from "~/components/EmojiPicker";

interface DayMoodModalProps {
  isOpen: boolean;
  date: Date;
  onClose: () => void;
}

function formatDayLabel(date: Date): string {
  const weekday = date
    .toLocaleDateString("pt-BR", { weekday: "long" })
    .replace("-feira", "");
  const month = date.toLocaleDateString("pt-BR", { month: "long" });
  return `${weekday}, ${date.getDate()} de ${month}`;
}

export function DayMoodModal({ isOpen, date, onClose }: DayMoodModalProps) {
  const { byDate, history, recentEmojis, saveDayMood } = useDayMood();
  const { notifyFeedback } = useFeatureRuntime();
  const dateStr = formatDateForURL(date);
  const current = byDate[dateStr] ?? null;

  const [emoji, setEmoji] = useState(current?.emoji ?? "");
  const [note, setNote] = useState(current?.note ?? "");
  const [saving, setSaving] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const dayHistory = useMemo(
    () => history.filter((entry) => entry.date === dateStr),
    [history, dateStr],
  );

  // Abrir sempre reflete o registro atual do dia (inclusive quando o emoji
  // chega por realtime em outra aba).
  useEffect(() => {
    if (!isOpen) return;
    setEmoji(current?.emoji ?? "");
    setNote(current?.note ?? "");
    setShowHistory(false);
  }, [isOpen, current?.emoji, current?.note]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Trava o scroll do documento enquanto o modal está aberto (o seletor tem
  // sua própria rolagem interna).
  useEffect(() => {
    if (!isOpen) return;

    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [isOpen]);

  const dirty =
    (current?.emoji ?? "") !== emoji || (current?.note ?? "") !== note.trim();

  const notesWithText = useMemo(
    () =>
      history
        .filter((entry) => entry.note.trim().length > 0 && entry.date !== dateStr)
        .slice(0, 6),
    [history, dateStr],
  );

  const handleSave = useCallback(async () => {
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
    onClose();
  }, [dateStr, emoji, note, notifyFeedback, onClose, saveDayMood, saving]);

  // Depois de todos os hooks: os early returns abaixo não podem mudar a ordem
  // deles entre renders (modal fechado vs. aberto).
  if (!isOpen) return null;

  // Sem DOM (SSR) não há portal: o app é SPA, então isso só acontece em teste.
  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className="modal modal-elevated day-mood-modal"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="modal-content day-mood-modal-content"
        role="dialog"
        aria-modal="true"
        aria-label="Escolher humor do dia"
      >
        <header className="day-mood-modal-header">
          <div className="day-mood-modal-heading">
            <span className="day-mood-modal-preview" aria-hidden>
              {emoji || DAY_MOOD_EMPTY_EMOJI}
            </span>
            <div>
              <h2 className="day-mood-modal-title">Humor do dia</h2>
              <p className="day-mood-modal-subtitle">{formatDayLabel(date)}</p>
            </div>
          </div>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label="Fechar"
            title="Fechar"
          >
            ×
          </button>
        </header>

        <div className="day-mood-modal-body">
          <EmojiPicker
            selectedEmoji={emoji}
            onSelect={setEmoji}
            recentEmojis={recentEmojis.slice(0, EMOJI_RECENTS_LIMIT)}
          />

          <label className="day-mood-note">
            <span className="emoji-picker-section-label">
              Nota do dia (opcional)
            </span>
            <textarea
              className="input day-mood-note-input"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={DAY_MOOD_NOTE_MAX_LENGTH}
              rows={3}
              placeholder={
                emoji
                  ? "Conte como foi o seu dia…"
                  : "Escolha um emoji para marcar o dia (a nota é opcional)."
              }
            />
            <span className="day-mood-note-counter">
              {note.length}/{DAY_MOOD_NOTE_MAX_LENGTH}
            </span>
          </label>

          {dayHistory.length > 0 && (
            <section className="day-mood-history">
              <button
                type="button"
                className="day-mood-history-toggle"
                onClick={() => setShowHistory((value) => !value)}
                aria-expanded={showHistory}
              >
                <span className="emoji-picker-section-label">
                  Histórico deste dia ({dayHistory.length})
                </span>
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className={showHistory ? "open" : ""}
                  aria-hidden
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
              {showHistory && (
                <ol className="day-mood-history-list">
                  {dayHistory.slice(0, 10).map((entry) => (
                    <li key={entry.id} className="day-mood-history-item">
                      <span className="day-mood-history-emoji" aria-hidden>
                        {entry.emoji}
                      </span>
                      <span className="day-mood-history-note">
                        {entry.note || "Sem nota"}
                      </span>
                      <time
                        className="day-mood-history-time"
                        dateTime={entry.selectedAt}
                      >
                        {formatHistoryTimestamp(entry.selectedAt)}
                      </time>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          )}

          {notesWithText.length > 0 && (
            <section className="day-mood-history">
              <span className="emoji-picker-section-label">
                Últimos dias com nota
              </span>
              <ul className="day-mood-history-list">
                {notesWithText.map((entry) => (
                  <li key={entry.id} className="day-mood-history-item">
                    <span className="day-mood-history-emoji" aria-hidden>
                      {entry.emoji}
                    </span>
                    <span className="day-mood-history-note">
                      {entry.note}
                    </span>
                    <time
                      className="day-mood-history-time"
                      dateTime={`${entry.date}T12:00:00`}
                    >
                      {formatHistoryTimestamp(entry.date)}
                    </time>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <footer className="day-mood-modal-footer">
          {(emoji || current) && (
            <UIButton
              variant="ghost"
              size="sm"
              type="button"
              onClick={() => {
                setEmoji("");
                setNote("");
              }}
              disabled={saving}
            >
              Limpar
            </UIButton>
          )}
          <UIButton
            variant="primary"
            size="sm"
            type="button"
            onClick={() => void handleSave()}
            disabled={saving || !dirty}
          >
            {saving ? "Salvando…" : "Salvar"}
          </UIButton>
        </footer>
      </div>
    </div>,
    document.body,
  );
}

/** Humor do dia (emoji + nota) exibido junto à data, desktop e mobile. */
export function DayMoodBadge({ date }: { date: Date }) {
  const { byDate } = useDayMood();
  const record = byDate[formatDateForURL(date)];
  if (!record || (!record.emoji && !record.note)) return null;

  return (
    <div className="day-mood-badge" title={record.note || "Humor do dia"}>
      {record.emoji && (
        <span className="day-mood-badge-emoji" aria-hidden>
          {record.emoji}
        </span>
      )}
      {record.note && <span className="day-mood-badge-note">{record.note}</span>}
    </div>
  );
}
