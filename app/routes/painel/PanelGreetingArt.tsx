import {
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { computePanelConstellationSky } from "@api/constellations";
import { NEUTRAL_WIND_KMH, type PanelWeatherKind } from "@api/weather";
import { DEFAULT_FAROL_PREFS, resolveFarolVisual } from "@shared/constants/farol";
import type { FarolPrefs } from "@shared/types";
import type { PanelTimePeriod } from "./panelViewModel";
import { projectPanelConstellationSky } from "./panelGreetingConstellations";
import {
  PANEL_SKY_WIDTH,
  resolvePanelMoonPath,
  resolvePanelSkyState,
  type PanelMoonSkyWindow,
} from "./panelGreetingSky";
import { PANEL_WAVE_ROWS } from "./panelGreetingWaves";
import { resolvePanelWindVisual } from "./panelGreetingWind";
import {
  PALM_LEFT,
  PALM_RIGHT,
  type PanelPalmGeometry,
} from "./panelGreetingPalms";

interface PanelGreetingArtProps {
  period: PanelTimePeriod;
  now: Date;
  moonIllumination: number;
  moonWaxing: boolean;
  moonRoute?: readonly PanelMoonSkyWindow[] | null;
  farolPrefs?: FarolPrefs;
  weather?: PanelWeatherKind;
  windKmh?: number;
}

const VIEWBOX_HEIGHT = 190;
const SUN_RAYS = Array.from({ length: 12 }, (_, index) => index * 30);
const SUN_RADIUS = 18;
const MOON_RADIUS = 19;
const SKY_PERIODS: PanelTimePeriod[] = [
  "dawn",
  "morning",
  "afternoon",
  "dusk",
  "night",
];
// Céu próprio da arte: cores fixas por período, sem acompanhar o tema do app.
const SKY_GRADIENT_STOPS: Record<
  PanelTimePeriod,
  Array<[string, string]>
> = {
  dawn: [
    ["0%", "#33427f"],
    ["40%", "#7d63a4"],
    ["72%", "#e59aa0"],
    ["100%", "#ffcf9e"],
  ],
  morning: [
    ["0%", "#5f9fe0"],
    ["45%", "#9ccbf4"],
    ["78%", "#d6edfc"],
    ["100%", "#f4fbff"],
  ],
  afternoon: [
    ["0%", "#3f8ad8"],
    ["45%", "#7ebdee"],
    ["78%", "#c8e8fb"],
    ["100%", "#eaf7ff"],
  ],
  dusk: [
    ["0%", "#2c2b66"],
    ["38%", "#744a87"],
    ["68%", "#d66c7c"],
    ["100%", "#ffb36b"],
  ],
  night: [
    ["0%", "#080f26"],
    ["42%", "#111d3d"],
    ["76%", "#1d2a55"],
    ["100%", "#313c72"],
  ],
};

const STARS = [
  { x: 0.2, y: 36, r: 1.6 },
  { x: 0.3, y: 62, r: 1.1 },
  { x: 0.41, y: 30, r: 1.4 },
  { x: 0.524, y: 52, r: 1 },
  { x: 0.605, y: 84, r: 1.2 },
  { x: 0.719, y: 18, r: 1.3 },
  { x: 0.914, y: 28, r: 1.2 },
  { x: 0.943, y: 98, r: 1.5 },
  { x: 0.352, y: 88, r: 0.9 },
  { x: 0.133, y: 78, r: 1 },
  { x: 0.819, y: 58, r: 1.1 },
  { x: 0.871, y: 108, r: 1.2 },
  { x: 0.66, y: 96, r: 0.9 },
  { x: 0.06, y: 42, r: 1.1 },
];
const SPARKLE = { x: 0.462, y: 66 };
// Estrelas cadentes ocasionais: aparecem só no entardecer e à noite, em
// posições e ciclos diferentes para não virarem um efeito constante.
const SHOOTING_STARS = [
  { name: "a", x: 0.82, y: 26, dx: -118, dy: 53, tailX: 34, tailY: -15 },
  { name: "b", x: 0.42, y: 46, dx: 112, dy: 49, tailX: -34, tailY: -15 },
];
const WEATHER_CLOUDS = [
  {
    x: 0.02,
    d: "M0 82c0-11 9-19 21-19 5-14 18-23 35-23 17 0 31 12 34 27 12 0 21 6 21 15H0z",
  },
  {
    x: 0.42,
    d: "M0 56c0-9 7-15 17-15 4-11 14-18 27-18 14 0 25 10 27 22 10 0 17 5 17 11H0z",
  },
  {
    x: 0.68,
    d: "M0 104c0-10 8-17 19-17 5-13 17-21 31-21 16 0 28 11 31 24 11 0 19 6 19 14H0z",
  },
];
const RAIN_DROPS = [
  { x: 0.03, y: 14, length: 10, delay: -0.12 },
  { x: 0.07, y: 46, length: 8, delay: -0.62 },
  { x: 0.12, y: 68, length: 11, delay: -0.3 },
  { x: 0.16, y: 24, length: 9, delay: -0.78 },
  { x: 0.21, y: 54, length: 12, delay: -0.44 },
  { x: 0.25, y: 10, length: 8, delay: -0.06 },
  { x: 0.3, y: 40, length: 10, delay: -0.52 },
  { x: 0.34, y: 72, length: 9, delay: -0.18 },
  { x: 0.39, y: 26, length: 11, delay: -0.7 },
  { x: 0.44, y: 58, length: 9, delay: -0.36 },
  { x: 0.48, y: 16, length: 12, delay: -0.84 },
  { x: 0.53, y: 44, length: 8, delay: -0.24 },
  { x: 0.57, y: 66, length: 10, delay: -0.58 },
  { x: 0.62, y: 22, length: 9, delay: -0.02 },
  { x: 0.66, y: 52, length: 11, delay: -0.66 },
  { x: 0.71, y: 12, length: 8, delay: -0.4 },
  { x: 0.75, y: 42, length: 10, delay: -0.76 },
  { x: 0.79, y: 70, length: 12, delay: -0.14 },
  { x: 0.84, y: 30, length: 9, delay: -0.48 },
  { x: 0.88, y: 60, length: 11, delay: -0.88 },
  { x: 0.92, y: 18, length: 8, delay: -0.28 },
  { x: 0.96, y: 48, length: 10, delay: -0.6 },
];
const LIGHTNING_PATH = "M232 22l-16 30h12l-9 26 22-36h-12l9-20z";
const SHORE_PATH =
  "M0 153C60 147 110 149 168 155c62 6 116-8 176-4 34 2 58 6 76 10";
const SHORE_INNER_PATH =
  "M0 156C60 150 110 152 168 158c62 6 116-8 176-4 34 2 58 6 76 10";
const GLINTS = [
  { cx: 72, cy: 139, rx: 6, ry: 0.8 },
  { cx: 166, cy: 141, rx: 4.5, ry: 0.7 },
  { cx: 258, cy: 138, rx: 5, ry: 0.8 },
  { cx: 336, cy: 143, rx: 6.5, ry: 0.8 },
  { cx: 118, cy: 146, rx: 5, ry: 0.8 },
  { cx: 300, cy: 148, rx: 5.5, ry: 0.8 },
  { cx: 388, cy: 147, rx: 4, ry: 0.7 },
];
const FOAM_BUBBLES = [
  { cx: 28, cy: 157, r: 1.6 },
  { cx: 102, cy: 153, r: 1.2 },
  { cx: 152, cy: 158, r: 1.8 },
  { cx: 222, cy: 161, r: 1.3 },
  { cx: 286, cy: 153, r: 1.6 },
  { cx: 352, cy: 154, r: 1.2 },
  { cx: 398, cy: 160, r: 1.5 },
];
// Caranguejos que dão uma espiada ocasional na areia, um de cada lado do
// cartão. Os ciclos e atrasos são diferentes de propósito para um aparecer
// de cada vez na maior parte do tempo.
const CRABS = [
  { side: "left", x: 34, y: 186 },
  { side: "right", x: 382, y: 186 },
] as const;
// Coluna de reflexo do sol/lua sobre a água: faixas curtas empilhadas que
// tremulam em tempos diferentes, acompanhando o x do astro.
const REFLECTION_ROWS = [
  { cy: 131.5, rx: 10, ry: 1.1 },
  { cy: 134.6, rx: 7.4, ry: 1 },
  { cy: 137.8, rx: 5.6, ry: 0.9 },
  { cy: 140.9, rx: 8, ry: 1 },
  { cy: 144.1, rx: 4.8, ry: 0.85 },
  { cy: 147.2, rx: 6.2, ry: 0.9 },
];

// Palmeiras em primeiro plano: cada uma traz a própria geometria (tronco,
// copa, folhas e cocos) e ângulo de inclinação, para não parecerem cópias.
// A compensação horizontal mantém o formato original em qualquer largura; o
// balanço fica em grupos internos com origem na base do tronco e na copa.
interface PanelPalmPlacement {
  name: "left" | "right";
  x: number;
  y: number;
  scale: number;
  geometry: PanelPalmGeometry;
}

const PALMS: PanelPalmPlacement[] = [
  { name: "left", x: 4, y: 208, scale: 0.76, geometry: PALM_LEFT },
  { name: "right", x: 410, y: 210, scale: 0.71, geometry: PALM_RIGHT },
];

// Mar, areia e ondas vivem no espaço fixo de 420 unidades e são esticados na
// horizontal para preencher a largura real do cartão. Conchas e estrela ficam
// dentro desse grupo; compensar o esticamento em torno do próprio centro
// mantém o formato original (sem virar oval/alongada em telas estreitas).
function keepShellShape(cx: number, cy: number, horizonScale: number): string {
  return `translate(${cx} ${cy}) scale(${1 / horizonScale} 1) translate(${-cx} ${-cy})`;
}

function useArtWidth(): [React.RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(PANEL_SKY_WIDTH);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;

    const measure = () => {
      const rect = element.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const next = (rect.width / rect.height) * VIEWBOX_HEIGHT;
      setWidth((current) =>
        Math.abs(current - next) > 0.5 ? Math.round(next * 10) / 10 : current,
      );
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return [ref, width];
}

/**
 * Ilustração decorativa do cartão de saudação: sol e lua percorrem o mesmo
 * arco do céu conforme a hora atual (sol de dia, lua na rota real de
 * nascer/pôr do dia com a fase iluminada), com nuvens, estrelas, pássaros,
 * veleiro, farol, reflexo na água e a praia. As cores são próprias da ilustração (paleta fixa
 * no CSS), sem depender do tema, e o viewBox acompanha a largura real do
 * cartão para o arco cruzar todo o horizonte.
 */
export const PanelGreetingArt = memo(function PanelGreetingArt({
  period,
  now,
  moonIllumination,
  moonWaxing,
  moonRoute,
  farolPrefs = DEFAULT_FAROL_PREFS,
  weather = "clear",
  windKmh = NEUTRAL_WIND_KMH,
}: PanelGreetingArtProps) {
  const [containerRef, skyWidth] = useArtWidth();

  // Fora da viewport as ondas não gastam frames repintando o SVG.
  useEffect(() => {
    const element = containerRef.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      element.classList.toggle(
        "panel-greeting-art--paused",
        !entry.isIntersecting,
      );
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [containerRef]);

  const previousWidthRef = useRef(skyWidth);
  const widthChanged = previousWidthRef.current !== skyWidth;
  useLayoutEffect(() => {
    previousWidthRef.current = skyWidth;
  }, [skyWidth]);
  const instantStyle = widthChanged ? { transition: "none" } : undefined;
  const hours =
    now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
  const sky = resolvePanelSkyState(hours, skyWidth, moonRoute);
  const constellationSky = useMemo(
    () => computePanelConstellationSky(now),
    [now],
  );
  const constellations = useMemo(
    () => projectPanelConstellationSky(constellationSky, skyWidth),
    [constellationSky, skyWidth],
  );
  const farolStyle = useMemo(() => {
    const wind = resolvePanelWindVisual(windKmh);
    return {
      ...resolveFarolVisual(farolPrefs),
      "--panel-wind-sway": wind.sway,
      "--panel-wind-time": wind.time,
    } as CSSProperties;
  }, [farolPrefs, windKmh]);
  const moonPath = resolvePanelMoonPath(
    MOON_RADIUS,
    moonIllumination,
    moonWaxing,
  );
  const horizonScale = skyWidth / PANEL_SKY_WIDTH;
  const cloudOffsetA = skyWidth * 0.24 - 103;
  const cloudOffsetB = skyWidth * 0.56 - 235;
  const birdsOffset = skyWidth * 0.58 - 260;

  const moonGlowOpacity = 0.08 + 0.2 * moonIllumination;
  const sunReflectionOpacity =
    sky.sun.opacity *
    (0.32 + 0.46 * Math.sin(Math.PI * sky.sun.progress));
  const moonReflectionOpacity =
    sky.moon.opacity *
    (0.12 + 0.58 * moonIllumination) *
    (0.5 + 0.5 * Math.sin(Math.PI * sky.moon.progress));
  // O reflexo vive dentro do grupo escalado na horizontal; divide o x pelo
  // mesmo fator para continuar alinhado ao astro em qualquer largura.
  const sunReflectionX = sky.sun.point.x / horizonScale;
  const moonReflectionX = sky.moon.point.x / horizonScale;

  return (
    <div
      ref={containerRef}
      className="panel-greeting-art"
      data-time={period}
      data-weather={weather}
      style={farolStyle}
      aria-hidden="true"
    >
      <svg
        viewBox={`0 0 ${skyWidth} ${VIEWBOX_HEIGHT}`}
        preserveAspectRatio="xMidYMid slice"
        focusable="false"
      >
        <defs>
          {SKY_PERIODS.map((skyPeriod) => (
            <linearGradient
              key={skyPeriod}
              id={`panel-greeting-sky-${skyPeriod}`}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              {SKY_GRADIENT_STOPS[skyPeriod].map(([offset, color]) => (
                <stop key={offset} offset={offset} stopColor={color} />
              ))}
            </linearGradient>
          ))}
          <radialGradient
            id="panel-greeting-sun-gradient"
            cx="34%"
            cy="32%"
            r="78%"
          >
            <stop offset="0%" stopColor="#fff8d6" />
            <stop offset="48%" stopColor="#fcd34d" />
            <stop offset="100%" stopColor="#f59e0b" />
          </radialGradient>
          <radialGradient id="panel-greeting-sun-halo-gradient">
            <stop
              offset="0%"
              className="panel-greeting-art-halo-stop-core"
            />
            <stop
              offset="62%"
              className="panel-greeting-art-halo-stop-mid"
            />
            <stop
              offset="100%"
              className="panel-greeting-art-halo-stop-far"
            />
          </radialGradient>
          <radialGradient id="panel-greeting-sun-halo-soft-gradient">
            <stop
              offset="0%"
              className="panel-greeting-art-halo-soft-stop-core"
            />
            <stop
              offset="55%"
              className="panel-greeting-art-halo-soft-stop-mid"
            />
            <stop
              offset="100%"
              className="panel-greeting-art-halo-soft-stop-far"
            />
          </radialGradient>
          <radialGradient
            id="panel-greeting-moon-gradient"
            cx="34%"
            cy="30%"
            r="82%"
          >
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="55%" stopColor="#f1f5f9" />
            <stop offset="100%" stopColor="#bfdbfe" />
          </radialGradient>
          <radialGradient id="panel-greeting-moon-glow-gradient">
            <stop
              offset="0%"
              className="panel-greeting-art-moon-glow-stop-core"
            />
            <stop
              offset="55%"
              className="panel-greeting-art-moon-glow-stop-mid"
            />
            <stop
              offset="100%"
              className="panel-greeting-art-moon-glow-stop-far"
            />
          </radialGradient>
          <clipPath id="panel-greeting-moon-lit-clip">
            <path d={moonPath} />
          </clipPath>
          <linearGradient
            id="panel-greeting-sea-gradient"
            x1="0"
            y1="0"
            x2="0"
            y2="1"
          >
            <stop
              offset="0%"
              className="panel-greeting-art-sea-stop-top"
            />
            <stop
              offset="100%"
              className="panel-greeting-art-sea-stop-bottom"
            />
          </linearGradient>
          <linearGradient
            id="panel-greeting-sand-gradient"
            x1="0"
            y1="0"
            x2="0"
            y2="1"
          >
            <stop
              offset="0%"
              className="panel-greeting-art-sand-stop-top"
            />
            <stop
              offset="100%"
              className="panel-greeting-art-sand-stop-bottom"
            />
          </linearGradient>
          <linearGradient
            id="panel-greeting-palm-trunk-gradient"
            x1="0"
            y1="0"
            x2="1"
            y2="0"
          >
            <stop
              offset="0%"
              className="panel-greeting-art-palm-trunk-stop-light"
            />
            <stop
              offset="52%"
              className="panel-greeting-art-palm-trunk-stop-mid"
            />
            <stop
              offset="100%"
              className="panel-greeting-art-palm-trunk-stop-dark"
            />
          </linearGradient>
          <radialGradient
            id="panel-greeting-palm-nut-gradient"
            cx="34%"
            cy="30%"
            r="78%"
          >
            <stop
              offset="0%"
              className="panel-greeting-art-palm-nut-stop-light"
            />
            <stop
              offset="55%"
              className="panel-greeting-art-palm-nut-stop-mid"
            />
            <stop
              offset="100%"
              className="panel-greeting-art-palm-nut-stop-dark"
            />
          </radialGradient>
          <linearGradient
            id="panel-greeting-tower-gradient"
            x1="0"
            y1="0"
            x2="1"
            y2="0"
          >
            <stop
              offset="0%"
              className="panel-greeting-art-tower-stop-light"
            />
            <stop
              offset="55%"
              className="panel-greeting-art-tower-stop-mid"
            />
            <stop
              offset="100%"
              className="panel-greeting-art-tower-stop-shade"
            />
          </linearGradient>
          <linearGradient
            id="panel-greeting-beacon-beam-left-gradient"
            x1="1"
            y1="0.5"
            x2="0"
            y2="0.5"
          >
            <stop
              offset="0%"
              className="panel-greeting-art-beacon-stop-near"
            />
            <stop
              offset="52%"
              className="panel-greeting-art-beacon-stop-mid"
            />
            <stop
              offset="100%"
              className="panel-greeting-art-beacon-stop-far"
            />
          </linearGradient>
          <linearGradient
            id="panel-greeting-beacon-beam-right-gradient"
            x1="0"
            y1="0.5"
            x2="1"
            y2="0.5"
          >
            <stop
              offset="0%"
              className="panel-greeting-art-beacon-stop-near"
            />
            <stop
              offset="52%"
              className="panel-greeting-art-beacon-stop-mid"
            />
            <stop
              offset="100%"
              className="panel-greeting-art-beacon-stop-far"
            />
          </linearGradient>
          <radialGradient id="panel-greeting-beacon-halo-gradient">
            <stop
              offset="0%"
              className="panel-greeting-art-beacon-halo-stop-core"
            />
            <stop
              offset="42%"
              className="panel-greeting-art-beacon-halo-stop-soft"
            />
            <stop
              offset="100%"
              className="panel-greeting-art-beacon-halo-stop-far"
            />
          </radialGradient>
          {PALMS.map((palm) => (
            <clipPath
              key={palm.name}
              id={`panel-greeting-palm-trunk-clip-${palm.name}`}
              clipPathUnits="userSpaceOnUse"
            >
              <path d={palm.geometry.trunkPath} />
            </clipPath>
          ))}
        </defs>

        <g className="panel-greeting-art-sky" aria-hidden="true">
          {SKY_PERIODS.map((skyPeriod) => (
            <rect
              key={skyPeriod}
              className={`panel-greeting-art-sky-layer panel-greeting-art-sky-layer--${skyPeriod}`}
              width={skyWidth}
              height={VIEWBOX_HEIGHT}
              fill={`url(#panel-greeting-sky-${skyPeriod})`}
            />
          ))}
        </g>

        <g className="panel-greeting-art-constellations" aria-hidden="true">
          {constellations.fieldStars.map((star, index) => (
            <circle
              key={`field-${index}`}
              className="panel-greeting-art-constellation-star panel-greeting-art-constellation-star--field"
              cx={star.x}
              cy={star.y}
              r={star.r}
              opacity={star.opacity}
            />
          ))}
          {constellations.constellations.map((constellation) => (
            <g
              key={constellation.id}
              className="panel-greeting-art-constellation"
              opacity={constellation.opacity}
            >
              <path
                className="panel-greeting-art-constellation-lines"
                d={constellation.linePath}
              />
              {constellation.stars.map((star, index) => (
                <circle
                  key={index}
                  className="panel-greeting-art-constellation-star panel-greeting-art-constellation-star--bright"
                  cx={star.x}
                  cy={star.y}
                  r={star.r}
                />
              ))}
            </g>
          ))}
        </g>

        <g className="panel-greeting-art-stars">
          {STARS.map((star, index) => (
            <circle
              key={index}
              className="panel-greeting-art-star"
              cx={skyWidth * star.x}
              cy={star.y}
              r={star.r}
            />
          ))}
          <path
            className="panel-greeting-art-star panel-greeting-art-star--sparkle"
            transform={`translate(${skyWidth * SPARKLE.x} ${SPARKLE.y})`}
            d="M0 0l2.2 6.2 6.2 2.2-6.2 2.2-2.2 6.2-2.2-6.2-6.2-2.2 6.2-2.2z"
          />
        </g>

        <g className="panel-greeting-art-shooting-stars" aria-hidden="true">
          {SHOOTING_STARS.map((star) => (
            <g
              key={star.name}
              transform={`translate(${skyWidth * star.x} ${star.y})`}
            >
              <g
                className={`panel-greeting-art-shooting-star panel-greeting-art-shooting-star--${star.name}`}
                style={
                  {
                    "--shooting-dx": `${star.dx}px`,
                    "--shooting-dy": `${star.dy}px`,
                  } as CSSProperties
                }
              >
                <line x1="0" y1="0" x2={star.tailX} y2={star.tailY} />
              </g>
            </g>
          ))}
        </g>

        {sky.sun.opacity > 0 ? (
          <g
            className="panel-greeting-art-astro panel-greeting-art-astro--sun"
            style={{
              ...instantStyle,
              transform: `translate(${sky.sun.point.x}px, ${sky.sun.point.y}px)`,
              opacity: sky.sun.opacity,
            }}
          >
            <circle className="panel-greeting-art-halo-soft" r="56" />
            <circle className="panel-greeting-art-halo" r="38" />
            <g className="panel-greeting-art-sun-rays">
              {SUN_RAYS.map((angle) => (
                <line
                  key={angle}
                  className="panel-greeting-art-sun-ray"
                  x1="0"
                  y1="-21"
                  x2="0"
                  y2="-26"
                  transform={`rotate(${angle})`}
                />
              ))}
            </g>
            <g className="panel-greeting-art-sun-body">
              <circle className="panel-greeting-art-sun" r={SUN_RADIUS} />
              <circle
                className="panel-greeting-art-sun-shine"
                cx="-5.5"
                cy="-6"
                r="5"
              />
            </g>
          </g>
        ) : null}

        {sky.moon.opacity > 0 ? (
          <g
            className="panel-greeting-art-astro panel-greeting-art-astro--moon"
            style={{
              ...instantStyle,
              transform: `translate(${sky.moon.point.x}px, ${sky.moon.point.y}px)`,
              opacity: sky.moon.opacity,
            }}
          >
            <circle
              className="panel-greeting-art-moon-glow"
              r="52"
              style={{ opacity: moonGlowOpacity }}
            />
            <g className="panel-greeting-art-moon-body">
              <circle
                className="panel-greeting-art-moon-shadow"
                r={MOON_RADIUS}
              />
              <path className="panel-greeting-art-moon-lit" d={moonPath} />
              <g
                className="panel-greeting-art-moon-craters"
                clipPath="url(#panel-greeting-moon-lit-clip)"
              >
                <circle cx="-5.4" cy="-5.4" r="3.2" />
                <circle cx="4.6" cy="3.8" r="2.4" />
                <circle cx="-2.9" cy="7.5" r="1.9" />
                <circle cx="8.3" cy="-6.2" r="1.7" />
              </g>
              <circle
                className="panel-greeting-art-moon-outline"
                r={MOON_RADIUS}
              />
            </g>
          </g>
        ) : null}

        <g className="panel-greeting-art-clouds">
          <g transform={`translate(${cloudOffsetA} 0)`}>
            <path
              className="panel-greeting-art-cloud"
              d="M70 76c0-7 6-12 13-12 3-8 11-13 20-13 10 0 18 7 20 16 8 0 14 4 14 9H70z"
            />
          </g>
          <g transform={`translate(${cloudOffsetB} 0)`}>
            <path
              className="panel-greeting-art-cloud"
              d="M206 106c0-6 5-10 11-10 3-7 9-11 17-11 8 0 15 5 17 13 7 0 12 3 12 8h-57z"
            />
          </g>
        </g>

        <g className="panel-greeting-art-birds">
          <g transform={`translate(${birdsOffset} 0)`}>
            <path
              className="panel-greeting-art-bird"
              d="M242 66q7-6 14 0q7-6 14 0"
            />
            <path
              className="panel-greeting-art-bird"
              d="M274 50q6-5 12 0q6-5 12 0"
            />
          </g>
        </g>

        <rect
          className="panel-greeting-art-weather-veil"
          width={skyWidth}
          height={127}
        />

        <g className="panel-greeting-art-weather-clouds" aria-hidden="true">
          {WEATHER_CLOUDS.map((cloud, index) => (
            <g key={index} transform={`translate(${skyWidth * cloud.x} 0)`}>
              <path className="panel-greeting-art-weather-cloud" d={cloud.d} />
            </g>
          ))}
        </g>

        <g className="panel-greeting-art-rain" aria-hidden="true">
          {RAIN_DROPS.map((drop, index) => (
            <line
              key={index}
              className="panel-greeting-art-rain-drop"
              x1={skyWidth * drop.x}
              y1={drop.y}
              x2={skyWidth * drop.x - 3}
              y2={drop.y + drop.length}
              style={
                { "--rain-delay": `${drop.delay}s` } as CSSProperties
              }
            />
          ))}
        </g>

        <g className="panel-greeting-art-lightning" aria-hidden="true">
          <rect
            className="panel-greeting-art-lightning-flash"
            width={skyWidth}
            height={127}
          />
          <path
            className="panel-greeting-art-lightning-bolt"
            d={LIGHTNING_PATH}
          />
        </g>

        <g transform={`scale(${horizonScale} 1)`}>
          <rect
            className="panel-greeting-art-sea"
            x="0"
            y="127"
            width="420"
            height="63"
            fill="url(#panel-greeting-sea-gradient)"
          />
          <path
            className="panel-greeting-art-horizon"
            d="M0 127H420"
          />
          <g className="panel-greeting-art-landmarks">
            <path
              className="panel-greeting-art-islet"
              d="M28 128c5-4 11-5 16-2 4-3 10-2 14 2z"
            />
            <g className="panel-greeting-art-boat">
              <path
                className="panel-greeting-art-boat-sail"
                d="M116 125V111l11 13z"
              />
              <path
                className="panel-greeting-art-boat-sail"
                d="M113 125v-10l-9 10z"
              />
              <line
                className="panel-greeting-art-boat-mast"
                x1="115"
                y1="110"
                x2="115"
                y2="126"
              />
              <path
                className="panel-greeting-art-boat-hull"
                d="M100 125h34l-4.5 4.5h-25z"
              />
            </g>
            <path
              className="panel-greeting-art-boat-wake"
              d="M96 131h42M103 133.3h27"
            />
            <g className="panel-greeting-art-lighthouse">
              <g className="panel-greeting-art-beacon-beams">
                <path
                  className="panel-greeting-art-beacon-beam panel-greeting-art-beacon-beam--left"
                  d="M352 97.6L314 85v25.2z"
                  fill="url(#panel-greeting-beacon-beam-left-gradient)"
                />
                <path
                  className="panel-greeting-art-beacon-beam panel-greeting-art-beacon-beam--right"
                  d="M352 97.6l38-12.6v25.2z"
                  fill="url(#panel-greeting-beacon-beam-right-gradient)"
                />
              </g>
              <g className="panel-greeting-art-beacon-glow">
                <circle
                  className="panel-greeting-art-beacon-halo"
                  cx="352"
                  cy="97.6"
                  r="17"
                  fill="url(#panel-greeting-beacon-halo-gradient)"
                />
              </g>
              <path
                className="panel-greeting-art-islet"
                d="M334 129c4-5 10-6 16-5 7-3 15-2 21 5z"
              />
              <path
                className="panel-greeting-art-lighthouse-tower"
                d="M346.5 128L348 103h8l1.5 25z"
              />
              <path
                className="panel-greeting-art-lighthouse-band"
                d="M347.4 118l.4-6h8.4l.4 6z"
              />
              <path
                className="panel-greeting-art-lighthouse-band"
                d="M348.4 107.5l.3-3h6.6l.3 3z"
              />
              <path
                className="panel-greeting-art-lighthouse-door"
                d="M350.5 128v-3.8a1.5 1.5 0 0 1 3 0V128z"
              />
              <rect
                className="panel-greeting-art-lighthouse-window"
                x="350.8"
                y="111"
                width="2.4"
                height="3.2"
                rx="1"
              />
              <rect
                className="panel-greeting-art-lighthouse-deck"
                x="345.5"
                y="101"
                width="13"
                height="2.4"
                rx="1"
              />
              <rect
                className="panel-greeting-art-lighthouse-lantern"
                x="348.6"
                y="94.6"
                width="6.8"
                height="6.4"
                rx="1"
              />
              <g className="panel-greeting-art-lighthouse-mullions">
                <line x1="350.3" y1="94.8" x2="350.3" y2="100.8" />
                <line x1="353.7" y1="94.8" x2="353.7" y2="100.8" />
              </g>
              <path
                className="panel-greeting-art-lighthouse-roof"
                d="M347.2 94.6L352 88.6l4.8 6z"
              />
              <line
                className="panel-greeting-art-lighthouse-finial"
                x1="352"
                y1="88.6"
                x2="352"
                y2="86.4"
              />
              <circle
                className="panel-greeting-art-beacon"
                cx="352"
                cy="97.6"
                r="2"
              />
              <g className="panel-greeting-art-beacon-reflections">
                <ellipse
                  className="panel-greeting-art-beacon-reflection panel-greeting-art-beacon-reflection--a"
                  cx="352"
                  cy="132"
                  rx="7"
                  ry="1"
                />
                <ellipse
                  className="panel-greeting-art-beacon-reflection panel-greeting-art-beacon-reflection--b"
                  cx="352"
                  cy="135"
                  rx="4.5"
                  ry="0.8"
                />
                <ellipse
                  className="panel-greeting-art-beacon-reflection panel-greeting-art-beacon-reflection--c"
                  cx="352"
                  cy="138.2"
                  rx="3"
                  ry="0.65"
                />
              </g>
            </g>
          </g>
          <g className="panel-greeting-art-waves">
            {PANEL_WAVE_ROWS.map((row) => (
              <g
                key={row.name}
                className={`panel-greeting-art-wave-row panel-greeting-art-wave-row--${row.name}`}
              >
                <g className="panel-greeting-art-wave-bob">
                  <path
                    className="panel-greeting-art-wave-band"
                    d={row.band}
                  />
                  <path
                    className="panel-greeting-art-wave-line"
                    d={row.line}
                  />
                </g>
              </g>
            ))}
          </g>
          <g className="panel-greeting-art-glints">
            {GLINTS.map((glint, index) => (
              <ellipse
                key={index}
                className="panel-greeting-art-glint"
                cx={glint.cx}
                cy={glint.cy}
                rx={glint.rx}
                ry={glint.ry}
              />
            ))}
          </g>
          {sunReflectionOpacity > 0.01 ? (
            <g
              className="panel-greeting-art-reflection panel-greeting-art-reflection--sun"
              style={{
                ...instantStyle,
                transform: `translate(${sunReflectionX}px, 0px)`,
                opacity: sunReflectionOpacity,
              }}
            >
              {REFLECTION_ROWS.map((row, index) => (
                <ellipse
                  key={index}
                  className="panel-greeting-art-reflection-row"
                  cx="0"
                  cy={row.cy}
                  rx={row.rx}
                  ry={row.ry}
                />
              ))}
            </g>
          ) : null}
          {moonReflectionOpacity > 0.01 ? (
            <g
              className="panel-greeting-art-reflection panel-greeting-art-reflection--moon"
              style={{
                ...instantStyle,
                transform: `translate(${moonReflectionX}px, 0px)`,
                opacity: moonReflectionOpacity,
              }}
            >
              {REFLECTION_ROWS.map((row, index) => (
                <ellipse
                  key={index}
                  className="panel-greeting-art-reflection-row"
                  cx="0"
                  cy={row.cy}
                  rx={row.rx}
                  ry={row.ry}
                />
              ))}
            </g>
          ) : null}
          <g className="panel-greeting-art-swash">
            <path
              className="panel-greeting-art-sand"
              d={SHORE_INNER_PATH + "V200H0z"}
              fill="url(#panel-greeting-sand-gradient)"
            />
            <path
              className="panel-greeting-art-wet-sand"
              d={SHORE_INNER_PATH}
            />
            <g className="panel-greeting-art-surf-group">
              <path
                className="panel-greeting-art-surf-glow"
                d={SHORE_PATH}
              />
              <path className="panel-greeting-art-surf" d={SHORE_PATH} />
            </g>
            <g className="panel-greeting-art-bubbles">
              {FOAM_BUBBLES.map((bubble, index) => (
                <circle
                  key={index}
                  className="panel-greeting-art-bubble"
                  cx={bubble.cx}
                  cy={bubble.cy}
                  r={bubble.r}
                />
              ))}
            </g>
          </g>
          <g className="panel-greeting-art-sand-detail">
            <path
              className="panel-greeting-art-sand-ripple"
              d="M84 182c8-2.4 17-2.4 25 0"
            />
            <path
              className="panel-greeting-art-sand-ripple"
              d="M132 187c6-1.8 13-1.8 19 0"
            />
            <path
              className="panel-greeting-art-sand-ripple"
              d="M252 184c7-2.1 15-2.1 22 0"
            />
            <path
              className="panel-greeting-art-sand-ripple"
              d="M318 187c5-1.6 12-1.6 18 0"
            />
            <circle
              className="panel-greeting-art-pebble"
              cx="76"
              cy="170"
              r="0.9"
              transform={keepShellShape(76, 170, horizonScale)}
            />
            <circle
              className="panel-greeting-art-pebble"
              cx="238"
              cy="171.5"
              r="1.1"
              transform={keepShellShape(238, 171.5, horizonScale)}
            />
            <circle
              className="panel-greeting-art-pebble"
              cx="330"
              cy="169"
              r="0.8"
              transform={keepShellShape(330, 169, horizonScale)}
            />
            <circle
              className="panel-greeting-art-pebble"
              cx="162"
              cy="184"
              r="0.9"
              transform={keepShellShape(162, 184, horizonScale)}
            />
          </g>
          <g className="panel-greeting-art-shells">
            <ellipse
              cx="58"
              cy="176"
              rx="4"
              ry="2.2"
              transform={`${keepShellShape(58, 176, horizonScale)} rotate(-12 58 176)`}
            />
            <circle
              cx="366"
              cy="180"
              r="2.4"
              transform={keepShellShape(366, 180, horizonScale)}
            />
            <path
              transform={keepShellShape(194, 174.3, horizonScale)}
              d="M194 167.5 L196 172.25 L201.13 172.68 L197.23 176.05 L198.41 181.07 L194 178.4 L189.59 181.07 L190.77 176.05 L186.87 172.68 L192 172.25 Z"
            />
          </g>
          <g className="panel-greeting-art-crabs">
            {CRABS.map((crab) => (
              <g
                key={crab.side}
                transform={`translate(${crab.x} ${crab.y})`}
              >
                <g transform={keepShellShape(crab.x, crab.y, horizonScale)}>
                  <g
                    className={`panel-greeting-art-crab panel-greeting-art-crab--${crab.side}`}
                  >
                    <g
                      className="panel-greeting-art-crab-figure"
                      transform={
                        crab.side === "right" ? "scale(-1 1)" : undefined
                      }
                    >
                      <ellipse
                        className="panel-greeting-art-crab-shadow"
                        cx="0"
                        cy="0.5"
                        rx="9"
                        ry="1.7"
                      />
                      <path
                        className="panel-greeting-art-crab-leg"
                        d="M-4.6 -3.4Q-7.4 -2.8 -9.6 -0.3M-3.6 -2.2Q-6.6 -1.4 -8.6 0.4M-2.4 -1.4Q-4.8 -0.6 -6.2 0.9M4.6 -3.4Q7.4 -2.8 9.6 -0.3M3.6 -2.2Q6.6 -1.4 8.6 0.4M2.4 -1.4Q4.8 -0.6 6.2 0.9"
                      />
                      <g className="panel-greeting-art-crab-claws">
                        <g className="panel-greeting-art-crab-claw">
                          <path
                            className="panel-greeting-art-crab-arm"
                            d="M-5 -4.2Q-7.2 -4.6 -8.2 -6.6"
                          />
                          <ellipse
                            className="panel-greeting-art-crab-claw-jaw panel-greeting-art-crab-claw-jaw--upper"
                            cx="-10"
                            cy="-8.8"
                            rx="2.7"
                            ry="1.15"
                            transform="rotate(-34 -10 -8.8)"
                          />
                          <ellipse
                            className="panel-greeting-art-crab-claw-jaw"
                            cx="-11.1"
                            cy="-6.9"
                            rx="2.6"
                            ry="1.1"
                            transform="rotate(16 -11.1 -6.9)"
                          />
                        </g>
                        <g className="panel-greeting-art-crab-claw">
                          <path
                            className="panel-greeting-art-crab-arm"
                            d="M5 -4.2Q7.2 -4.6 8.2 -6.6"
                          />
                          <ellipse
                            className="panel-greeting-art-crab-claw-jaw panel-greeting-art-crab-claw-jaw--upper"
                            cx="10"
                            cy="-8.8"
                            rx="2.7"
                            ry="1.15"
                            transform="rotate(34 10 -8.8)"
                          />
                          <ellipse
                            className="panel-greeting-art-crab-claw-jaw"
                            cx="11.1"
                            cy="-6.9"
                            rx="2.6"
                            ry="1.1"
                            transform="rotate(-16 11.1 -6.9)"
                          />
                        </g>
                      </g>
                      <ellipse
                        className="panel-greeting-art-crab-shell"
                        cx="0"
                        cy="-3.7"
                        rx="6.1"
                        ry="3.8"
                      />
                      <ellipse
                        className="panel-greeting-art-crab-shell-light"
                        cx="-1.9"
                        cy="-5.4"
                        rx="2.7"
                        ry="1.05"
                      />
                      <ellipse
                        className="panel-greeting-art-crab-shell-dark"
                        cx="1.5"
                        cy="-1.7"
                        rx="3.6"
                        ry="1.15"
                      />
                      <circle
                        className="panel-greeting-art-crab-spot"
                        cx="-2.6"
                        cy="-3.2"
                        r="0.5"
                      />
                      <circle
                        className="panel-greeting-art-crab-spot"
                        cx="2.1"
                        cy="-4.5"
                        r="0.45"
                      />
                      <circle
                        className="panel-greeting-art-crab-spot"
                        cx="3.2"
                        cy="-2.7"
                        r="0.4"
                      />
                      <path
                        className="panel-greeting-art-crab-mouth"
                        d="M-1.3 -4.7Q0 -3.9 1.3 -4.7"
                      />
                      <line
                        className="panel-greeting-art-crab-eye-stalk"
                        x1="-1.9"
                        y1="-6.5"
                        x2="-2.4"
                        y2="-9.1"
                      />
                      <line
                        className="panel-greeting-art-crab-eye-stalk"
                        x1="1.9"
                        y1="-6.5"
                        x2="2.4"
                        y2="-9.1"
                      />
                      <circle
                        className="panel-greeting-art-crab-eye"
                        cx="-2.4"
                        cy="-9.6"
                        r="1.35"
                      />
                      <circle
                        className="panel-greeting-art-crab-eye"
                        cx="2.4"
                        cy="-9.6"
                        r="1.35"
                      />
                      <circle
                        className="panel-greeting-art-crab-eye-shine"
                        cx="-2.8"
                        cy="-10"
                        r="0.45"
                      />
                      <circle
                        className="panel-greeting-art-crab-eye-shine"
                        cx="2"
                        cy="-10"
                        r="0.45"
                      />
                    </g>
                  </g>
                </g>
              </g>
            ))}
          </g>
          <g className="panel-greeting-art-palms">
            {PALMS.map((palm) => {
              const { geometry } = palm;
              return (
                <g
                  key={palm.name}
                  transform={`translate(${palm.x} ${palm.y}) scale(${
                    palm.scale / horizonScale
                  } ${palm.scale})`}
                >
                  <g
                    className={`panel-greeting-art-palm panel-greeting-art-palm--${palm.name}`}
                  >
                    <path
                      className="panel-greeting-art-palm-trunk"
                      d={geometry.trunkPath}
                      fill="url(#panel-greeting-palm-trunk-gradient)"
                    />
                    <g
                      className="panel-greeting-art-palm-rings"
                      clipPath={`url(#panel-greeting-palm-trunk-clip-${palm.name})`}
                    >
                      {geometry.rings.map((ring, index) => (
                        <path key={index} d={ring} />
                      ))}
                    </g>
                    <path
                      className="panel-greeting-art-palm-trunk-highlight"
                      d={geometry.highlight}
                      clipPath={`url(#panel-greeting-palm-trunk-clip-${palm.name})`}
                    />
                    <g
                      transform={`translate(${geometry.crown.x} ${geometry.crown.y})`}
                    >
                      <g
                        className={`panel-greeting-art-palm-fronds panel-greeting-art-palm-fronds--${palm.name}`}
                      >
                        {geometry.fronds.map((frond, index) => (
                          <g
                            key={index}
                            className="panel-greeting-art-palm-frond-group"
                          >
                            <path
                              className={`panel-greeting-art-palm-frond panel-greeting-art-palm-frond--${frond.tone}`}
                              d={frond.d}
                            />
                            <path
                              className="panel-greeting-art-palm-frond-shade"
                              d={frond.shade}
                            />
                            <path
                              className="panel-greeting-art-palm-frond-spot"
                              d={frond.spots}
                            />
                            <path
                              className="panel-greeting-art-palm-frond-spot panel-greeting-art-palm-frond-spot--light"
                              d={frond.spotsLight}
                            />
                            <path
                              className="panel-greeting-art-palm-spine"
                              d={frond.spine}
                            />
                          </g>
                        ))}
                        <g className="panel-greeting-art-palm-nuts">
                          {geometry.nuts.map((nut, index) => (
                            <g
                              key={index}
                              className="panel-greeting-art-palm-nut"
                            >
                              <circle
                                className="panel-greeting-art-palm-nut-skin"
                                cx={nut.cx}
                                cy={nut.cy}
                                r={nut.r}
                              />
                              {nut.dots.map((dot, dotIndex) => (
                                <circle
                                  key={dotIndex}
                                  className={`panel-greeting-art-palm-nut-dot panel-greeting-art-palm-nut-dot--${dot.tone}`}
                                  cx={dot.cx}
                                  cy={dot.cy}
                                  r={dot.r}
                                />
                              ))}
                            </g>
                          ))}
                        </g>
                      </g>
                    </g>
                  </g>
                </g>
              );
            })}
          </g>
        </g>
      </svg>
    </div>
  );
});
