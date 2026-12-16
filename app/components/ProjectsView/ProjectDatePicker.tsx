import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MONTH_LABELS_FULL, WEEKDAY_LABELS_SHORT } from "@shared/constants";
import { formatDateForURL, parseDateFromURL } from "@shared/utils/dateUtils";

interface ProjectDatePickerProps {
  value?: string;
  taskTitle?: string;
  onSelect: (dateStr: string | undefined) => void;
}

const POPOVER_WIDTH = 276;
const POPOVER_HEIGHT = 352;

function formatDateLabel(dateStr: string): string {
  const date = parseDateFromURL(dateStr);
  return `${date.getDate()} de ${MONTH_LABELS_FULL[date.getMonth()]}`;
}

function formatDateShortLabel(dateStr: string): string {
  const date = parseDateFromURL(dateStr);
  const month = MONTH_LABELS_FULL[date.getMonth()].slice(0, 3).toLowerCase();
  return `${date.getDate()} ${month}`;
}

function ChevronIcon({ direction }: { direction: "left" | "right" }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polyline points={direction === "left" ? "15 18 9 12 15 6" : "9 18 15 12 9 6"} />
    </svg>
  );
}

export function ProjectDatePicker({
  value,
  taskTitle = "",
  onSelect,
}: ProjectDatePickerProps) {
  const [open, setOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState(() => {
    const base = value ? parseDateFromURL(value) : new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });
  const [position, setPosition] = useState<{ top: number; left: number } | null>(
    null,
  );
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const todayStr = formatDateForURL(new Date());

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const left = Math.min(
      Math.max(8, rect.right - POPOVER_WIDTH),
      Math.max(8, window.innerWidth - POPOVER_WIDTH - 8),
    );
    let top = rect.bottom + 8;
    if (top + POPOVER_HEIGHT > window.innerHeight - 8) {
      top = Math.max(8, rect.top - POPOVER_HEIGHT - 8);
    }
    setPosition({ top, left });
  }, []);

  const openPicker = () => {
    const base = value ? parseDateFromURL(value) : new Date();
    setViewMonth(new Date(base.getFullYear(), base.getMonth(), 1));
    setPosition(null);
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    updatePosition();

    const handleViewportChange = () => updatePosition();
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (popoverRef.current?.contains(target)) return;
      if (triggerRef.current?.contains(target)) return;
      setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    window.addEventListener("resize", handleViewportChange);
    window.addEventListener("scroll", handleViewportChange, true);
    document.addEventListener("pointerdown", handlePointerDown, true);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("resize", handleViewportChange);
      window.removeEventListener("scroll", handleViewportChange, true);
      document.removeEventListener("pointerdown", handlePointerDown, true);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, updatePosition]);

  const cells = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const start = new Date(year, month, 1 - firstWeekday, 12);
    return Array.from({ length: 42 }, (_, index) => {
      const day = new Date(start);
      day.setDate(start.getDate() + index);
      return day;
    });
  }, [viewMonth]);

  const shiftMonth = (delta: number) => {
    setViewMonth(
      (current) => new Date(current.getFullYear(), current.getMonth() + delta, 1),
    );
  };

  const handleSelect = (dateStr: string | undefined) => {
    onSelect(dateStr);
    setOpen(false);
  };

  const triggerLabel = value
    ? `Data da tarefa${taskTitle ? ` ${taskTitle}` : ""}: ${formatDateLabel(value)}`
    : `Definir data da tarefa${taskTitle ? ` ${taskTitle}` : ""}`;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`project-task-date-btn${value ? " has-date" : ""}`}
        aria-label={triggerLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        title={
          value
            ? `Data: ${formatDateLabel(value)} · clique para mudar`
            : "Definir data no painel"
        }
        onClick={() => {
          if (open) setOpen(false);
          else openPicker();
        }}
      >
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <line x1="3" y1="10" x2="21" y2="10" />
          <line x1="8" y1="3" x2="8" y2="7" />
          <line x1="16" y1="3" x2="16" y2="7" />
        </svg>
        {value && (
          <span className="project-task-date-label">
            {formatDateShortLabel(value)}
          </span>
        )}
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popoverRef}
            className="project-date-popover"
            role="dialog"
            aria-label="Escolher data da tarefa"
            style={{
              top: position?.top ?? -9999,
              left: position?.left ?? -9999,
            }}
          >
            <div className="project-date-head">
              <button
                type="button"
                className="project-date-nav"
                onClick={() => shiftMonth(-1)}
                aria-label="Mês anterior"
                title="Mês anterior"
              >
                <ChevronIcon direction="left" />
              </button>
              <span className="project-date-month">
                {MONTH_LABELS_FULL[viewMonth.getMonth()]}{" "}
                {viewMonth.getFullYear()}
              </span>
              <button
                type="button"
                className="project-date-nav"
                onClick={() => shiftMonth(1)}
                aria-label="Próximo mês"
                title="Próximo mês"
              >
                <ChevronIcon direction="right" />
              </button>
            </div>

            <div className="project-date-weekdays" aria-hidden="true">
              {WEEKDAY_LABELS_SHORT.map((label) => (
                <span key={label}>{label}</span>
              ))}
            </div>

            <div className="project-date-grid">
              {cells.map((day) => {
                const dateStr = formatDateForURL(day);
                const isOutside = day.getMonth() !== viewMonth.getMonth();
                const isToday = dateStr === todayStr;
                const isSelected = value === dateStr;
                return (
                  <button
                    key={dateStr}
                    type="button"
                    className="project-date-day"
                    data-outside={isOutside ? "true" : "false"}
                    data-today={isToday ? "true" : "false"}
                    data-selected={isSelected ? "true" : "false"}
                    aria-pressed={isSelected}
                    aria-label={`${day.getDate()} de ${MONTH_LABELS_FULL[day.getMonth()]}`}
                    aria-current={isToday ? "date" : undefined}
                    onClick={() => handleSelect(dateStr)}
                  >
                    {day.getDate()}
                  </button>
                );
              })}
            </div>

            <div className="project-date-footer">
              <button
                type="button"
                className="project-date-foot-btn"
                onClick={() => handleSelect(todayStr)}
              >
                Hoje
              </button>
              {value && (
                <button
                  type="button"
                  className="project-date-foot-btn project-date-foot-btn--clear"
                  onClick={() => handleSelect(undefined)}
                >
                  Remover data
                </button>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
