import type { PanelTimePeriod } from "./panelViewModel";
import {
  resolvePanelMoonPath,
  resolvePanelSkyState,
} from "./panelGreetingSky";

interface PanelGreetingArtProps {
  period: PanelTimePeriod;
  now: Date;
  moonIllumination: number;
  moonWaxing: boolean;
}

const SUN_RAYS = Array.from({ length: 12 }, (_, index) => index * 30);
const MOON_RADIUS = 21;

/**
 * Ilustração decorativa do cartão de saudação: sol e lua percorrem o mesmo
 * arco do céu conforme a hora atual (sol de dia, lua à noite com a fase do
 * dia), com nuvens, estrelas, pássaros e colinas. As cores são próprias da
 * ilustração (paleta fixa no CSS), sem depender do tema.
 */
export function PanelGreetingArt({
  period,
  now,
  moonIllumination,
  moonWaxing,
}: PanelGreetingArtProps) {
  const hours =
    now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
  const sky = resolvePanelSkyState(hours);
  const moonPath = resolvePanelMoonPath(
    MOON_RADIUS,
    moonIllumination,
    moonWaxing,
  );

  return (
    <div className="panel-greeting-art" data-time={period} aria-hidden="true">
      <svg
        viewBox="0 0 420 190"
        preserveAspectRatio="xMidYMax slice"
        focusable="false"
      >
        <defs>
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
          <clipPath id="panel-greeting-moon-lit-clip">
            <path d={moonPath} />
          </clipPath>
        </defs>

        <g className="panel-greeting-art-arc">
          <path
            className="panel-greeting-art-arc-glow"
            d="M 168 126 Q 282 -66 404 126"
          />
          <path
            className="panel-greeting-art-arc-line"
            d="M 168 126 Q 282 -66 404 126"
          />
        </g>

        <g className="panel-greeting-art-stars">
          <circle className="panel-greeting-art-star" cx="84" cy="36" r="1.6" />
          <circle className="panel-greeting-art-star" cx="126" cy="62" r="1.1" />
          <circle className="panel-greeting-art-star" cx="172" cy="30" r="1.4" />
          <circle className="panel-greeting-art-star" cx="220" cy="52" r="1" />
          <circle className="panel-greeting-art-star" cx="254" cy="84" r="1.2" />
          <circle className="panel-greeting-art-star" cx="302" cy="18" r="1.3" />
          <circle className="panel-greeting-art-star" cx="384" cy="28" r="1.2" />
          <circle className="panel-greeting-art-star" cx="396" cy="98" r="1.5" />
          <circle className="panel-greeting-art-star" cx="148" cy="88" r="0.9" />
          <circle className="panel-greeting-art-star" cx="56" cy="78" r="1" />
          <circle className="panel-greeting-art-star" cx="344" cy="58" r="1.1" />
          <circle className="panel-greeting-art-star" cx="366" cy="108" r="1.2" />
          <path
            className="panel-greeting-art-star panel-greeting-art-star--sparkle"
            d="M194 66l2.2 6.2 6.2 2.2-6.2 2.2-2.2 6.2-2.2-6.2-6.2-2.2 6.2-2.2z"
          />
        </g>

        <g transform="translate(350 24)">
          <g className="panel-greeting-art-shooting-star">
            <line x1="0" y1="0" x2="-34" y2="-15" />
          </g>
        </g>

        {sky.sun.opacity > 0 ? (
          <g
            className="panel-greeting-art-astro panel-greeting-art-astro--sun"
            style={{
              transform: `translate(${sky.sun.point.x}px, ${sky.sun.point.y}px)`,
              opacity: sky.sun.opacity,
            }}
          >
            <circle className="panel-greeting-art-halo-soft" r="64" />
            <circle className="panel-greeting-art-halo" r="42" />
            <circle
              className="panel-greeting-art-ring panel-greeting-art-ring--outer"
              r="39"
            />
            <circle className="panel-greeting-art-ring" r="31" />
            <g className="panel-greeting-art-sun-rays">
              {SUN_RAYS.map((angle) => (
                <line
                  key={angle}
                  className="panel-greeting-art-sun-ray"
                  x1="0"
                  y1="-23"
                  x2="0"
                  y2="-29"
                  transform={`rotate(${angle})`}
                />
              ))}
            </g>
            <g className="panel-greeting-art-sun-body">
              <circle className="panel-greeting-art-sun" r="19" />
              <circle
                className="panel-greeting-art-sun-shine"
                cx="-6.5"
                cy="-7"
                r="6"
              />
            </g>
          </g>
        ) : null}

        {sky.moon.opacity > 0 ? (
          <g
            className="panel-greeting-art-astro panel-greeting-art-astro--moon"
            style={{
              transform: `translate(${sky.moon.point.x}px, ${sky.moon.point.y}px)`,
              opacity: sky.moon.opacity,
            }}
          >
            <circle className="panel-greeting-art-moon-glow" r="58" />
            <circle className="panel-greeting-art-moon-ring" r="31" />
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
                <circle cx="-6" cy="-6" r="3.4" />
                <circle cx="5" cy="4" r="2.6" />
                <circle cx="-3" cy="8" r="2" />
                <circle cx="9" cy="-7" r="1.8" />
              </g>
              <circle
                className="panel-greeting-art-moon-outline"
                r={MOON_RADIUS}
              />
            </g>
          </g>
        ) : null}

        <g className="panel-greeting-art-clouds">
          <path
            className="panel-greeting-art-cloud"
            d="M70 76c0-7 6-12 13-12 3-8 11-13 20-13 10 0 18 7 20 16 8 0 14 4 14 9H70z"
          />
          <path
            className="panel-greeting-art-cloud"
            d="M206 106c0-6 5-10 11-10 3-7 9-11 17-11 8 0 15 5 17 13 7 0 12 3 12 8h-57z"
          />
        </g>

        <g className="panel-greeting-art-birds">
          <path
            className="panel-greeting-art-bird"
            d="M242 66q7-6 14 0q7-6 14 0"
          />
          <path
            className="panel-greeting-art-bird"
            d="M274 50q6-5 12 0q6-5 12 0"
          />
        </g>

        <path
          className="panel-greeting-art-hill panel-greeting-art-hill--far"
          d="M0 130C54 104 98 112 150 120c54 8 94-24 148-18 40 4 86 20 122 28v60H0z"
        />
        <path
          className="panel-greeting-art-hill panel-greeting-art-hill--mid"
          d="M0 150c60-20 112-12 172-6 60 6 100-20 156-14 38 4 68 14 92 20v40H0z"
        />
        <path
          className="panel-greeting-art-hill panel-greeting-art-hill--near"
          d="M0 170c52-12 102-8 156-2 60 8 108-10 162-8 42 2 76 8 102 12v18H0z"
        />
      </svg>
    </div>
  );
}
