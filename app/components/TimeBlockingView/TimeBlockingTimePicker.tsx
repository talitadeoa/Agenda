import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { formatMinutesToTime, parseTimeToMinutes } from "@shared/utils/timeBlocking";

const TIME_STEP_MINUTES = 15;
const MINUTES_PER_DAY = 24 * 60;

const BASE_TIME_OPTIONS = Array.from(
  { length: MINUTES_PER_DAY / TIME_STEP_MINUTES },
  (_, index) => formatMinutesToTime(index * TIME_STEP_MINUTES),
);

interface TimeBlockingTimePickerProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

/**
 * Seletor de horário do diálogo do bloco. Substitui o `<input type="time">`
 * nativo — que no mobile abre o seletor do sistema sem relação com o tema do
 * app — por um menu próprio com os tokens de tema (claro/escuro/glass).
 */
export function TimeBlockingTimePicker({
  label,
  value,
  onChange,
}: TimeBlockingTimePickerProps) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{
    top: number;
    left: number;
    width: number;
  } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const selectedRef = useRef<HTMLButtonElement>(null);
  const labelId = useId();

  const options = useMemo(() => {
    if (!value || BASE_TIME_OPTIONS.includes(value)) return BASE_TIME_OPTIONS;
    // Mantém um horário fora da grade de 15 min visível/selecionável.
    const parsed = parseTimeToMinutes(value);
    if (parsed === null) return BASE_TIME_OPTIONS;
    return [...BASE_TIME_OPTIONS, value].sort((a, b) => {
      return (parseTimeToMinutes(a) ?? 0) - (parseTimeToMinutes(b) ?? 0);
    });
  }, [value]);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const width = Math.min(
      252,
      Math.max(rect.width, 208),
      Math.max(160, window.innerWidth - 16),
    );
    const left = Math.min(
      Math.max(8, rect.left),
      Math.max(8, window.innerWidth - width - 8),
    );
    const menuHeight = Math.min(280, window.innerHeight - 24);
    let top = rect.bottom + 6;
    if (top + menuHeight > window.innerHeight - 8) {
      top = Math.max(8, rect.top - menuHeight - 6);
    }
    setPosition({ top, left, width });
  }, []);

  useEffect(() => {
    if (!open) return;

    updatePosition();
    const handleViewportChange = () => updatePosition();
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (menuRef.current?.contains(target)) return;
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
    const frame = window.requestAnimationFrame(() => {
      selectedRef.current?.scrollIntoView({ block: "nearest" });
    });

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", handleViewportChange);
      window.removeEventListener("scroll", handleViewportChange, true);
      document.removeEventListener("pointerdown", handlePointerDown, true);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, updatePosition]);

  const toggle = () => {
    if (open) {
      setOpen(false);
      return;
    }
    setPosition(null);
    setOpen(true);
  };

  return (
    <div className="time-blocking-field">
      <span className="time-blocking-field-label" id={labelId}>
        {label}
      </span>
      <button
        ref={triggerRef}
        type="button"
        className="time-blocking-time-trigger"
        aria-labelledby={`${labelId} ${labelId}-value`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={toggle}
      >
        <span id={`${labelId}-value`}>{value || "--:--"}</span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <polyline points="12 7 12 12 15.5 14" />
        </svg>
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            className="time-blocking-time-menu"
            role="listbox"
            aria-labelledby={labelId}
            style={{
              top: position?.top ?? -9999,
              left: position?.left ?? -9999,
              width: position?.width ?? 220,
            }}
          >
            {options.map((option) => {
              const selected = option === value;
              return (
                <button
                  key={option}
                  ref={selected ? selectedRef : undefined}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className={`time-blocking-time-option${selected ? " is-selected" : ""}`}
                  onClick={() => {
                    onChange(option);
                    setOpen(false);
                  }}
                >
                  {option}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </div>
  );
}
