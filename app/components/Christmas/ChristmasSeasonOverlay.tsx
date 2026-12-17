import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useAuth } from "@core/auth";
import { isChristmasSeason } from "@shared/utils/christmas";

interface ChristmasLight {
  left: number;
  top: number;
  color: string;
  delay: number;
}

const CHRISTMAS_LIGHTS: ChristmasLight[] = [
  { left: 10, top: 10, color: "var(--color-christmas-red)", delay: 0 },
  { left: 20, top: 2, color: "var(--color-christmas-gold)", delay: 0.35 },
  { left: 30, top: 10, color: "var(--color-christmas-green)", delay: 0.7 },
  { left: 40, top: 2, color: "var(--color-christmas-blue)", delay: 1.05 },
  { left: 50, top: 10, color: "var(--color-christmas-pink)", delay: 0.2 },
  { left: 60, top: 2, color: "var(--color-christmas-gold)", delay: 0.55 },
  { left: 70, top: 10, color: "var(--color-christmas-red)", delay: 0.9 },
  { left: 80, top: 2, color: "var(--color-christmas-green)", delay: 0.15 },
  { left: 90, top: 10, color: "var(--color-christmas-blue)", delay: 0.45 },
];

interface Snowflake {
  left: number;
  delay: number;
  duration: number;
  drift: number;
  size: number;
  spin: number;
  opacity: number;
}

/** Ruído determinístico para as posições da neve não mudarem a cada render. */
function seeded(index: number, salt: number): number {
  const value = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
  return value - Math.floor(value);
}

const SNOWFLAKES: Snowflake[] = Array.from({ length: 28 }, (_, index) => ({
  left: 2 + seeded(index, 1) * 96,
  delay: seeded(index, 2) * 0.85,
  duration: 3.2 + seeded(index, 3) * 1.8,
  drift: (seeded(index, 4) - 0.5) * 140,
  size: 9 + seeded(index, 5) * 10,
  spin: (seeded(index, 6) - 0.5) * 360,
  opacity: 0.55 + seeded(index, 7) * 0.4,
}));

const SNOW_DURATION_MS = 6000;

function ChristmasLights() {
  return (
    <div className="christmas-lights" aria-hidden="true">
      <svg
        className="christmas-lights-wire"
        viewBox="0 0 1000 18"
        preserveAspectRatio="none"
        focusable="false"
      >
        <path
          d="M0 4C50 4 50 14 100 14C150 14 150 4 200 4C250 4 250 14 300 14C350 14 350 4 400 4C450 4 450 14 500 14C550 14 550 4 600 4C650 4 650 14 700 14C750 14 750 4 800 4C850 4 850 14 900 14C950 14 950 4 1000 4"
          fill="none"
          stroke="var(--color-christmas-green-deep)"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {CHRISTMAS_LIGHTS.map((light, index) => (
        <span
          key={index}
          className="christmas-light"
          style={{
            "--light-x": `${light.left}%`,
            "--light-top": `${light.top}px`,
            "--light-color": light.color,
            "--light-delay": `${light.delay}s`,
          } as CSSProperties}
        >
          <span className="christmas-light-cap" />
          <span className="christmas-light-bulb" />
        </span>
      ))}
    </div>
  );
}

function Snowfall() {
  const [visible, setVisible] = useState(() => {
    if (typeof window === "undefined") return false;
    return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  useEffect(() => {
    if (!visible) return;
    const timeout = window.setTimeout(() => setVisible(false), SNOW_DURATION_MS);
    return () => window.clearTimeout(timeout);
  }, [visible]);

  if (!visible) return null;

  return (
    <div className="christmas-snowfall" aria-hidden="true">
      {SNOWFLAKES.map((flake, index) => (
        <span
          key={index}
          className="christmas-snowflake"
          style={{
            "--snow-x": `${flake.left}vw`,
            "--snow-delay": `${flake.delay}s`,
            "--snow-duration": `${flake.duration}s`,
            "--snow-drift": `${flake.drift}px`,
            "--snow-size": `${flake.size}px`,
            "--snow-spin": `${flake.spin}deg`,
            "--snow-opacity": flake.opacity,
          } as CSSProperties}
        >
          ❄
        </span>
      ))}
    </div>
  );
}

/**
 * Enfeites globais de Natal: pisca-pisca no topo e uma nevezinha breve quando
 * o app é aberto ou quando o usuário entra na conta. Fica fora da árvore de
 * layout para aparecer também nas telas standalone e no login.
 */
export function ChristmasSeasonOverlay() {
  const { user, authReady } = useAuth();
  const [snowKey, setSnowKey] = useState(0);
  const previousUserIdRef = useRef<string | null | undefined>(undefined);
  const seasonal = isChristmasSeason();

  useEffect(() => {
    if (!seasonal || !authReady) return;

    const userId = user?.id ?? null;
    const previousUserId = previousUserIdRef.current;
    previousUserIdRef.current = userId;

    // Primeira resolução da sessão (entrada no app) ou login de fato.
    if (previousUserId === undefined || (previousUserId === null && userId !== null)) {
      setSnowKey((key) => key + 1);
    }
  }, [seasonal, authReady, user?.id]);

  if (!seasonal) return null;

  return (
    <>
      <ChristmasLights />
      {snowKey > 0 && <Snowfall key={snowKey} />}
    </>
  );
}
