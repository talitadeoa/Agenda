import {
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  SEMESTER_COUNT,
  applySemesterResistance,
  clampSemester,
  getSemesterSwipeTarget,
  lunationSemester,
  semesterLabel,
  splitBySemester,
  useLunations,
} from "@features/lunations";
import {
  getSwipeReleaseVelocity,
  pushSwipeSample,
  type SwipeSample,
} from "@shared/utils/swipeOffset";
import { UITextarea } from "@shared/ui";
import { phaseLabels } from "@shared/constants/lunar";
import { formatDateForURL } from "@shared/utils/dateUtils";
import {
  MONTH_LABELS_FULL,
  MONTH_LABELS_LOWER,
} from "@shared/constants";
import type { LunationEvent } from "@shared/types";
import { MoonDisc } from "./MoonDisc";

const WAVE_AMPLITUDE = 14;
/** Movimento mínimo para o gesto virar arrasto (e não um toque na lua). */
const DRAG_TOLERANCE_PX = 10;

function monthName(date: string): string {
  const [, month] = date.split("-");
  return MONTH_LABELS_FULL[Number(month) - 1] ?? month ?? date;
}

function monthShort(date: string): string {
  const [, month] = date.split("-");
  return MONTH_LABELS_LOWER[Number(month) - 1] ?? month ?? date;
}

function dayOfMonth(date: string): string {
  const [, , day] = date.split("-");
  return day ?? date;
}

function fullDate(date: string): string {
  const [year, month, day] = date.split("-");
  if (!year || !month || !day) return date;
  return `${day} de ${monthName(date)} de ${year}`;
}

function defaultMoonFor(moons: LunationEvent[]): LunationEvent | null {
  if (moons.length === 0) return null;
  const today = formatDateForURL(new Date());

  for (let index = moons.length - 1; index >= 0; index -= 1) {
    const moon = moons[index];
    if (moon.date <= today) return moon;
  }

  return moons[0];
}

interface MoonButtonProps {
  moon: LunationEvent;
  index: number;
  total: number;
  direction: 1 | -1;
  isActive: boolean;
  hasNote: boolean;
  onSelect: (date: string) => void;
}

function MoonButton({
  moon,
  index,
  total,
  direction,
  isActive,
  hasNote,
  onSelect,
}: MoonButtonProps) {
  const label = phaseLabels[moon.stage];
  const wave = Math.sin((index / total) * Math.PI * 2) * WAVE_AMPLITUDE * direction;
  const sign = moon.signName ? ` em ${moon.signName}` : "";
  const description = `${label}${sign} — ${fullDate(moon.date)}${hasNote ? " — com manifestação registrada" : ""}`;

  return (
    <button
      type="button"
      className={`lunations-moon ${moon.stage === "full" ? "lunations-moon--bright" : "lunations-moon--dark"} ${isActive ? "is-active" : ""} ${hasNote ? "has-note" : ""}`}
      style={
        {
          "--moon-rise": `${wave.toFixed(1)}px`,
          "--moon-order": index,
        } as CSSProperties
      }
      onClick={() => onSelect(moon.date)}
      aria-pressed={isActive}
      aria-label={description}
      title={description}
    >
      <span className="lunations-moon-disc">
        <MoonDisc stage={moon.stage} date={moon.date} />
      </span>
      <span className="lunations-moon-caption" aria-hidden>
        <span className="lunations-moon-day">{dayOfMonth(moon.date)}</span>
        <span className="lunations-moon-month">{monthShort(moon.date)}</span>
      </span>
      {hasNote && <span className="lunations-moon-note" aria-hidden />}
    </button>
  );
}

interface MoonRowProps {
  moons: LunationEvent[];
  direction: 1 | -1;
  activeDate: string | null;
  texts: Record<string, string>;
  onSelect: (date: string) => void;
}

function MoonRow({ moons, direction, activeDate, texts, onSelect }: MoonRowProps) {
  return (
    <div
      className={`lunations-row ${direction === 1 ? "lunations-row--new" : "lunations-row--full"}`}
    >
      {moons.map((moon, index) => (
        <MoonButton
          key={moon.date}
          moon={moon}
          index={index}
          total={moons.length}
          direction={direction}
          isActive={activeDate === moon.date}
          hasNote={(texts[moon.date] ?? "").trim().length > 0}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}

interface DragState {
  startX: number;
  startY: number;
  pointerId: number;
  samples: SwipeSample[];
  locked: boolean;
}

interface LunationsViewProps {
  onBack: () => void;
}

export function LunationsView({ onBack }: LunationsViewProps) {
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [semester, setSemester] = useState(() =>
    lunationSemester(formatDateForURL(new Date())),
  );
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef<DragState | null>(null);
  const suppressClickRef = useRef(false);

  const { newMoons, fullMoons, texts, loading, updateText, flushText } =
    useLunations(year);

  const semesters = useMemo(() => {
    const newBySemester = splitBySemester(newMoons);
    const fullBySemester = splitBySemester(fullMoons);

    return newBySemester.map((semesterNewMoons, index) => {
      const semesterFullMoons = fullBySemester[index] ?? [];
      const all = [...semesterNewMoons, ...semesterFullMoons].sort((a, b) =>
        a.date.localeCompare(b.date),
      );

      return { newMoons: semesterNewMoons, fullMoons: semesterFullMoons, all };
    });
  }, [newMoons, fullMoons]);

  const allMoons = useMemo(
    () => semesters.flatMap((group) => group.all),
    [semesters],
  );

  const activeMoon = useMemo(() => {
    const explicit = selectedDate
      ? allMoons.find((moon) => moon.date === selectedDate)
      : undefined;
    return explicit ?? defaultMoonFor(allMoons);
  }, [allMoons, selectedDate]);

  const activeText = activeMoon ? (texts[activeMoon.date] ?? "") : "";

  const handleSelect = (date: string) => {
    if (activeMoon && activeMoon.date !== date) flushText(activeMoon.date);
    setSelectedDate(date);
  };

  const goToSemester = (next: number) => {
    const target = clampSemester(next);
    if (target === semester) return;

    if (activeMoon) flushText(activeMoon.date);
    setSemester(target);

    const fallback = defaultMoonFor(semesters[target]?.all ?? []);
    if (fallback && fallback.date !== activeMoon?.date) setSelectedDate(fallback.date);
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;

    suppressClickRef.current = false;
    dragRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      pointerId: event.pointerId,
      samples: [{ x: event.clientX, t: event.timeStamp }],
      locked: false,
    };
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;

    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;

    if (!drag.locked) {
      if (Math.abs(dx) < DRAG_TOLERANCE_PX && Math.abs(dy) < DRAG_TOLERANCE_PX) return;
      // Gesto mais vertical que horizontal: deixa o body rolar.
      if (Math.abs(dy) >= Math.abs(dx)) {
        dragRef.current = null;
        return;
      }
      drag.locked = true;
      event.currentTarget.setPointerCapture(drag.pointerId);
      setIsDragging(true);
    }

    drag.samples = pushSwipeSample(drag.samples, {
      x: event.clientX,
      t: event.timeStamp,
    });
    setDragOffset(
      applySemesterResistance(
        dx,
        semester > 0,
        semester < SEMESTER_COUNT - 1,
      ),
    );
  };

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag) return;

    setIsDragging(false);
    setDragOffset(0);
    if (!drag.locked) return;

    const dx = event.clientX - drag.startX;
    const velocity = getSwipeReleaseVelocity(
      pushSwipeSample(drag.samples, { x: event.clientX, t: event.timeStamp }),
    );

    suppressClickRef.current = true;
    // O click do arrasto, se houver, acontece antes deste timeout — ele só
    // garante que um arrasto sem click não engula o próximo toque.
    window.setTimeout(() => {
      suppressClickRef.current = false;
    }, 0);
    goToSemester(getSemesterSwipeTarget(semester, dx, velocity));
  };

  const cancelDrag = () => {
    dragRef.current = null;
    setIsDragging(false);
    setDragOffset(0);
  };

  const handleClickCapture = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (!suppressClickRef.current) return;
    suppressClickRef.current = false;
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <div className="lunations-page">
      <div className="lunations-cosmos" aria-hidden>
        <span className="lunations-stars lunations-stars--far" />
        <span className="lunations-stars lunations-stars--dust" />
        <span className="lunations-stars lunations-stars--near" />
        <span className="lunations-nebula" />
        <span className="lunations-horizon" />
        <span className="lunations-vignette" />
      </div>

      <header className="lunations-header">
        <button
          type="button"
          className="lunations-back"
          onClick={onBack}
          aria-label="Voltar"
          title="Voltar"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>

        <div className="lunations-heading">
          <span className="lunations-kicker">Ciclo lunar</span>
          <h1 className="lunations-title">Lunações</h1>
        </div>

        <div className="lunations-year-nav">
          <button
            type="button"
            className="lunations-year-btn"
            onClick={() => setYear((value) => value - 1)}
            aria-label="Ano anterior"
            title="Ano anterior"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
          <span className="lunations-year-label">{year}</span>
          <button
            type="button"
            className="lunations-year-btn"
            onClick={() => setYear((value) => value + 1)}
            aria-label="Próximo ano"
            title="Próximo ano"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        </div>
      </header>

      <div className="lunations-body">
        <div className="lunations-orbit">
          <div className="lunations-semesters" role="group" aria-label="Semestre">
            {Array.from({ length: SEMESTER_COUNT }, (_, index) => (
              <button
                key={index}
                type="button"
                className={`lunations-semester ${semester === index ? "is-active" : ""}`}
                onClick={() => goToSemester(index)}
                aria-pressed={semester === index}
              >
                {semesterLabel(index)}
              </button>
            ))}
          </div>

          <div
            className={`lunations-viewport ${isDragging ? "is-dragging" : ""}`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={endDrag}
            onPointerCancel={cancelDrag}
            onClickCapture={handleClickCapture}
          >
            <div
              className={`lunations-track ${isDragging ? "is-dragging" : ""}`}
              style={{
                transform: `translate3d(calc(${-semester * 100}% + ${dragOffset.toFixed(1)}px), 0, 0)`,
              }}
            >
              {semesters.map((group, index) => (
                <div
                  key={`${year}-${index}`}
                  className="lunations-pane"
                  aria-hidden={index !== semester}
                  inert={index !== semester}
                >
                  <MoonRow
                    moons={group.newMoons}
                    direction={1}
                    activeDate={activeMoon?.date ?? null}
                    texts={texts}
                    onSelect={handleSelect}
                  />
                  <MoonRow
                    moons={group.fullMoons}
                    direction={-1}
                    activeDate={activeMoon?.date ?? null}
                    texts={texts}
                    onSelect={handleSelect}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        <section className="lunations-manifest">
          {loading || !activeMoon ? (
            <p className="lunations-status">Alinhando as luas…</p>
          ) : (
            <div className="lunations-manifest-inner" key={activeMoon.date}>
              <div className="lunations-manifest-head">
                <span className="lunations-manifest-moon">
                  <MoonDisc stage={activeMoon.stage} date={activeMoon.date} />
                </span>
                <div className="lunations-manifest-meta">
                  <span className="lunations-manifest-phase">
                    {phaseLabels[activeMoon.stage]}
                    {activeMoon.signName ? ` em ${activeMoon.signName}` : ""}
                  </span>
                  <h2 className="lunations-manifest-date">
                    {fullDate(activeMoon.date)}
                  </h2>
                </div>
                {activeMoon.signSymbol && (
                  <span className="lunations-manifest-sign" aria-hidden>
                    {activeMoon.signSymbol}
                  </span>
                )}
              </div>

              <UITextarea
                id={`lunation-note-${activeMoon.date}`}
                className="lunations-textarea"
                value={activeText}
                placeholder="Escreva suas manifestações e desejos…"
                aria-label={`Manifestações — ${phaseLabels[activeMoon.stage]} de ${fullDate(activeMoon.date)}`}
                onChange={(event) => updateText(activeMoon.date, event.target.value)}
                onBlur={() => flushText(activeMoon.date)}
              />

              <p className="lunations-manifest-foot">
                Salvo automaticamente no dia desta lunação
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
