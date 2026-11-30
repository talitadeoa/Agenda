import { useEffect, useMemo, useRef, useState } from "react";
import { metaTextureClass } from "@shared/constants";
import { formatDateForURL } from "@shared/utils/dateUtils";
import { useMetas } from "@features/metas";
import { describeMetaStatus, isMetaExpired } from "@features/metas/domain/metaPeriod";

type MetasCarouselVariant = "calendar" | "week" | "notes" | "mobile";

interface MetasCarouselProps {
  variant?: MetasCarouselVariant;
  onOpen: () => void;
}

const AUTOPLAY_MS = 6000;
const SWIPE_THRESHOLD = 40;

export function MetasCarousel({ variant = "notes", onOpen }: MetasCarouselProps) {
  const { metas } = useMetas();
  const today = formatDateForURL(new Date());

  const activeMetas = useMemo(
    () =>
      metas
        .filter((meta) => meta.active && !isMetaExpired(meta, today))
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [metas, today],
  );

  const [index, setIndex] = useState(0);
  const pausedRef = useRef(false);
  const touchStartRef = useRef<number | null>(null);
  const swipedRef = useRef(false);

  const count = activeMetas.length;

  useEffect(() => {
    if (index > count - 1) setIndex(0);
  }, [index, count]);

  useEffect(() => {
    if (count <= 1) return;
    const timer = window.setInterval(() => {
      if (pausedRef.current) return;
      setIndex((value) => (value + 1) % count);
    }, AUTOPLAY_MS);
    return () => window.clearInterval(timer);
  }, [count]);

  if (count === 0) return null;

  const safeIndex = Math.min(index, count - 1);
  const current = activeMetas[safeIndex];

  return (
    <div
      className={`metas-carousel metas-carousel--${variant}`}
      role="group"
      aria-roledescription="carrossel"
      aria-label="Metas ativas"
      onPointerEnter={() => {
        pausedRef.current = true;
      }}
      onPointerLeave={() => {
        pausedRef.current = false;
      }}
      onTouchStart={(event) => {
        const touch = event.touches[0];
        touchStartRef.current = touch ? touch.clientX : null;
        swipedRef.current = false;
      }}
      onTouchEnd={(event) => {
        const startX = touchStartRef.current;
        touchStartRef.current = null;
        if (startX === null || count <= 1) return;
        const touch = event.changedTouches[0];
        if (!touch) return;
        const deltaX = touch.clientX - startX;
        if (Math.abs(deltaX) < SWIPE_THRESHOLD) return;
        swipedRef.current = true;
        setIndex((value) =>
          deltaX < 0 ? (value + 1) % count : (value - 1 + count) % count,
        );
      }}
    >
      <button
        key={current.id}
        type="button"
        className={`metas-carousel-slide ${metaTextureClass(current.texture)}`}
        title={`Abrir metas · ${describeMetaStatus(current, today)}`}
        aria-label={`Abrir metas: ${current.text || "Meta"}`}
        onClick={() => {
          if (swipedRef.current) {
            swipedRef.current = false;
            return;
          }
          onOpen();
        }}
      >
        <span className="metas-carousel-name">{current.text || "Meta"}</span>
      </button>
    </div>
  );
}
