/**
 * LunarNotesAccordion
 *
 * Visualização das notas agrupadas pelas 4 fases principais da lua.
 * Exibida no painel de notas quando o modo de calendário é "lunar".
 *
 * Fases:
 *   🌑 Lua Nova       — "new"
 *   🌓 Quarto Crescente — "waxing-crescent" | "first-quarter" | "waxing-gibbous"
 *   🌕 Lua Cheia       — "full"
 *   🌗 Quarto Minguante — "waning-gibbous" | "last-quarter" | "waning-crescent"
 */

import { useState, useMemo } from "react";
import type { NoteBlock, LunarDayInfo, CheckboxStyle } from "@shared/types";
import { MONTH_LABELS_FULL, WEEKDAY_LABELS_LOWER } from "@shared/constants";

// ── Tipos ─────────────────────────────────────────────────────────────

type MainPhase = "nova" | "crescente" | "cheia" | "minguante";

interface PhaseConfig {
  id: MainPhase;
  label: string;
  emoji: string;
  description: string;
}

const MAIN_PHASES: PhaseConfig[] = [
  { id: "nova",       label: "Lua Nova",          emoji: "🌑", description: "Intenção e renovação" },
  { id: "crescente",  label: "Quarto Crescente",  emoji: "🌓", description: "Ação e crescimento" },
  { id: "cheia",      label: "Lua Cheia",         emoji: "🌕", description: "Plenitude e clareza" },
  { id: "minguante",  label: "Quarto Minguante",  emoji: "🌗", description: "Reflexão e conclusão" },
];

// ── Helpers ───────────────────────────────────────────────────────────

/**
 * Mapeia o label da fase lunar para uma das 4 fases principais.
 * Usa o campo `phaseLabel` ou `phase` do LunarDayInfo.
 */
function getMainPhase(lunarInfo: LunarDayInfo | undefined): MainPhase {
  const label = lunarInfo?.phaseLabel || lunarInfo?.phase || "";
  if (!label) return "nova";
  if (label === "Lua Nova") return "nova";
  if (label === "Lua Cheia") return "cheia";
  const lower = label.toLowerCase();
  if (lower.includes("crescente") || lower.includes("quarto crescente")) return "crescente";
  if (lower.includes("minguante") || lower.includes("quarto minguante")) return "minguante";
  return "nova";
}

function formatDateLabel(dateStr: string): string {
  const [, , dayStr] = dateStr.split("-");
  const day = parseInt(dayStr, 10);
  const date = new Date(dateStr + "T12:00:00");
  const weekday = WEEKDAY_LABELS_LOWER[date.getDay()];
  return `${day} · ${weekday}`;
}

// ── Props ─────────────────────────────────────────────────────────────

interface LunarNotesAccordionProps {
  selectedDate: Date;
  selectedDateStr: string;
  notesByDate: Record<string, NoteBlock[]>;
  lunarData: Record<string, LunarDayInfo>;
  loading: boolean;
  onNavigateToDate: (date: Date) => void;
  onToggleCompletion: (noteId: string, dateStr: string, completed: boolean) => void;
  checkboxStyle?: CheckboxStyle;
}

// ── Componente ────────────────────────────────────────────────────────

export function LunarNotesAccordion({
  selectedDate,
  selectedDateStr,
  notesByDate,
  lunarData,
  loading,
  onNavigateToDate,
  onToggleCompletion,
  checkboxStyle = "minimal",
}: LunarNotesAccordionProps) {
  const year = selectedDate.getFullYear();
  const month = selectedDate.getMonth();

  const [openPhases, setOpenPhases] = useState<Set<MainPhase>>(
    () => new Set<MainPhase>(),
  );

  // ── Agrupamento ─────────────────────────────────────────────────────

  const phaseGroups = useMemo<Record<MainPhase, Array<{ dateStr: string; notes: NoteBlock[] }>>>(() => {
    const groups: Record<MainPhase, Array<{ dateStr: string; notes: NoteBlock[] }>> = {
      nova: [],
      crescente: [],
      cheia: [],
      minguante: [],
    };

    for (const [dateStr, notes] of Object.entries(notesByDate)) {
      if (notes.length === 0) continue;
      const lunar = lunarData[dateStr];
      const phase = getMainPhase(lunar);
      groups[phase].push({ dateStr, notes });
    }

    // Ordenar por data dentro de cada grupo
    for (const phase of Object.keys(groups) as MainPhase[]) {
      groups[phase].sort((a, b) => a.dateStr.localeCompare(b.dateStr));
    }

    return groups;
  }, [notesByDate, lunarData]);

  const totalNotes = useMemo(
    () => Object.values(notesByDate).reduce((sum, notes) => sum + notes.length, 0),
    [notesByDate],
  );

  // ── Handlers ─────────────────────────────────────────────────────────

  const togglePhase = (phase: MainPhase) => {
    setOpenPhases((prev) => {
      const next = new Set(prev);
      if (next.has(phase)) next.delete(phase);
      else next.add(phase);
      return next;
    });
  };

  const handleDateClick = (dateStr: string) => {
    const [y, m, d] = dateStr.split("-").map(Number);
    onNavigateToDate(new Date(y, m - 1, d));
  };

  // ── Render ───────────────────────────────────────────────────────────

  return (
    <div className="lunar-notes-accordion">

      {/* Cabeçalho */}
      <div className="lunar-notes-header">
        <div className="lunar-notes-header-info">
          <h2 className="lunar-notes-title">Notas Lunares</h2>
          <span className="lunar-notes-month">
            {MONTH_LABELS_FULL[month]} {year}
          </span>
        </div>
      </div>

      {/* Estado de carregamento */}
      {loading && (
        <div className="lunar-notes-loading">
          <span className="lunar-notes-loading-icon">🌕</span>
          <span>Carregando notas...</span>
        </div>
      )}

      {/* Estado vazio */}
      {!loading && totalNotes === 0 && (
        <div className="lunar-notes-empty">
          <span className="lunar-notes-empty-icon">🌑</span>
          <p>Nenhuma nota neste mês.</p>
          <p className="lunar-notes-empty-sub">
            Selecione um dia no calendário e comece a escrever.
          </p>
        </div>
      )}

      {/* Accordion das fases */}
      {!loading && (
        <div className="lunar-accordion-list">
          {MAIN_PHASES.map((phase) => {
            const entries = phaseGroups[phase.id];
            const count = entries.reduce((s, e) => s + e.notes.length, 0);
            const isOpen = openPhases.has(phase.id);

            return (
              <div
                key={phase.id}
                className={`lunar-accordion-group ${isOpen ? "open" : ""}`}
              >
                {/* Header do grupo */}
                <button
                  className="lunar-accordion-header"
                  onClick={() => togglePhase(phase.id)}
                  aria-expanded={isOpen}
                >
                  <span className="lunar-accordion-emoji" aria-hidden="true">
                    {phase.emoji}
                  </span>
                  <div className="lunar-accordion-label-wrap">
                    <span className="lunar-accordion-label">{phase.label}</span>
                    <span className="lunar-accordion-description">{phase.description}</span>
                  </div>
                  {count > 0 && (
                    <span className="lunar-accordion-badge">{count}</span>
                  )}
                  <svg
                    className="lunar-accordion-chevron"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>

                {/* Corpo colapsável */}
                {isOpen && (
                  <div className="lunar-accordion-body">
                    {entries.length === 0 ? (
                      <p className="lunar-accordion-empty">
                        Nenhuma nota nesta fase.
                      </p>
                    ) : (
                      entries.map(({ dateStr, notes }) => {
                        const isSelectedDay = dateStr === selectedDateStr;
                        const dayLunar = lunarData[dateStr];

                        return (
                          <div
                            key={dateStr}
                            className={`lunar-date-group ${isSelectedDay ? "selected-day" : ""}`}
                          >
                            {/* Sub-cabeçalho da data (clicável → navega) */}
                            <button
                              className="lunar-date-header"
                              onClick={() => handleDateClick(dateStr)}
                              title={`Ir para ${formatDateLabel(dateStr)}`}
                            >
                              <span className="lunar-date-emoji" aria-hidden="true">
                                {dayLunar?.emoji || phase.emoji}
                              </span>
                              <span className="lunar-date-text">
                                {formatDateLabel(dateStr)}
                              </span>
                              {isSelectedDay && (
                                <span className="lunar-date-today-badge">hoje</span>
                              )}
                              <svg
                                className="lunar-date-arrow"
                                width="12"
                                height="12"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                aria-hidden="true"
                              >
                                <polyline points="9 18 15 12 9 6" />
                              </svg>
                            </button>

                            {/* Lista de notas */}
                            <div className="lunar-note-list">
                              {notes.map((note) => (
                                <div
                                  key={note.id}
                                  className={`lunar-note-item ${note.completed ? "completed" : ""}`}
                                >
                                  {note.isCheckbox ? (
                                    <button
                                      className={`lunar-note-checkbox ${checkboxStyle} ${note.completed ? "checked" : ""}`}
                                      onClick={() =>
                                        onToggleCompletion(note.id, dateStr, !note.completed)
                                      }
                                      aria-label={
                                        note.completed ? "Desmarcar tarefa" : "Marcar como concluída"
                                      }
                                    >
                                      {note.completed && (
                                        <svg
                                          width="9"
                                          height="9"
                                          viewBox="0 0 24 24"
                                          fill="none"
                                          stroke="currentColor"
                                          strokeWidth="3"
                                          aria-hidden="true"
                                        >
                                          <polyline points="20 6 9 17 4 12" />
                                        </svg>
                                      )}
                                    </button>
                                  ) : (
                                    <span className="lunar-note-bullet" aria-hidden="true">
                                      ·
                                    </span>
                                  )}
                                  <span
                                    className={`lunar-note-text ${note.completed ? "done" : ""}`}
                                  >
                                    {note.text}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
