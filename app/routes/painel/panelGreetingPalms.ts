// Geometria das palmeiras em primeiro plano da arte da saudação. Cada
// palmeira tem tronco, anéis, copa, folhagem e cocos próprios para não
// parecerem cópias espelhadas. Folha = nervura (stroke) + folíolos (um único
// path preenchido), com curvatura e gravidade proporcionais ao comprimento.

export type PanelPalmFrondTone = "back" | "mid" | "light";

export interface PanelPalmFrond {
  /** Contorno preenchido de todos os folíolos da folha. */
  d: string;
  /** Nervura central, desenhada como stroke. */
  spine: string;
  tone: PanelPalmFrondTone;
}

export interface PanelPalmNut {
  cx: number;
  cy: number;
  r: number;
}

export interface PanelPalmGeometry {
  trunkPath: string;
  rings: string[];
  highlight: string;
  crown: { x: number; y: number };
  fronds: PanelPalmFrond[];
  nuts: PanelPalmNut[];
}

interface FrondSpec {
  /** Direção a partir da copa: 0° direita, 90° baixo, 180° esquerda. */
  angle: number;
  length: number;
  /** Queda da ponta em fração do comprimento. */
  droop: number;
  /** Comprimento máximo dos folíolos. */
  width: number;
  leaflets: number;
  tone: PanelPalmFrondTone;
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function point(x: number, y: number): string {
  return `${round(x)} ${round(y)}`;
}

export function buildPalmFrond(spec: FrondSpec): PanelPalmFrond {
  const radians = (spec.angle * Math.PI) / 180;
  const dirX = Math.cos(radians);
  const dirY = Math.sin(radians);
  const length = spec.length;

  // Espinha em Bézier quadrática: sai na direção da folha, arqueia para cima
  // no meio e cai na ponta.
  const p0 = { x: 0, y: 0 };
  const p1 = {
    x: dirX * length * 0.52,
    y: dirY * length * 0.52 - length * 0.16,
  };
  const p2 = {
    x: dirX * length,
    y: dirY * length + spec.droop * length,
  };

  const at = (t: number) => {
    const inv = 1 - t;
    return {
      x: inv * inv * p0.x + 2 * inv * t * p1.x + t * t * p2.x,
      y: inv * inv * p0.y + 2 * inv * t * p1.y + t * t * p2.y,
    };
  };
  const tangent = (t: number) => {
    const tx = 2 * (1 - t) * (p1.x - p0.x) + 2 * t * (p2.x - p1.x);
    const ty = 2 * (1 - t) * (p1.y - p0.y) + 2 * t * (p2.y - p1.y);
    const mag = Math.hypot(tx, ty) || 1;
    return { x: tx / mag, y: ty / mag };
  };

  const leaflets: string[] = [];
  for (let index = 1; index <= spec.leaflets; index += 1) {
    const t = index / (spec.leaflets + 1);
    const base = at(t);
    const tan = tangent(t);
    const normal = { x: -tan.y, y: tan.x };
    // Perfil do folíolo: curto na base e na ponta, máximo no terço médio.
    const profile =
      Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.94 + 0.03)), 0.72) *
      (1 - 0.35 * t);
    const halfBase = length * 0.017;

    for (const side of [1, -1]) {
      // Pequena variação determinística por folíolo evita o aspecto de pente.
      const variation =
        1 + 0.09 * Math.sin(index * 1.37 + (side > 0 ? 0 : 1.1));
      const leafLength = spec.width * profile * variation;
      // Inclina o folíolo para a ponta da folha e deixa a gravidade cair.
      let vx = normal.x * side + tan.x * 0.5;
      let vy = normal.y * side + tan.y * 0.5 + 0.22;
      const mag = Math.hypot(vx, vy) || 1;
      vx /= mag;
      vy /= mag;

      const ax = base.x - tan.x * halfBase;
      const ay = base.y - tan.y * halfBase;
      const bx = base.x + tan.x * halfBase;
      const by = base.y + tan.y * halfBase;
      const tx = base.x + vx * leafLength;
      const ty = base.y + vy * leafLength;
      // Controles levemente assimétricos dão uma leve curva ao folíolo.
      const c1x = base.x + vx * leafLength * 0.58;
      const c1y = base.y + vy * leafLength * 0.58 - leafLength * 0.05;
      const c2x = base.x + vx * leafLength * 0.52;
      const c2y = base.y + vy * leafLength * 0.52 + leafLength * 0.1;

      leaflets.push(
        `M${point(ax, ay)}Q${point(c1x, c1y)} ${point(tx, ty)}` +
          `Q${point(c2x, c2y)} ${point(bx, by)}Z`,
      );
    }
  }

  return {
    d: leaflets.join(""),
    spine: `M${point(p0.x, p0.y)}Q${point(p1.x, p1.y)} ${point(p2.x, p2.y)}`,
    tone: spec.tone,
  };
}

const TONE_ORDER: Record<PanelPalmFrondTone, number> = {
  back: 0,
  mid: 1,
  light: 2,
};

function buildFronds(specs: FrondSpec[]): PanelPalmFrond[] {
  return [...specs]
    .sort((a, b) => TONE_ORDER[a.tone] - TONE_ORDER[b.tone])
    .map(buildPalmFrond);
}

// Palmeira da esquerda: alta, majestosa, inclinada para dentro do quadro,
// tronco mais reto e copa cheia com folhas longas.
export const PALM_LEFT: PanelPalmGeometry = {
  trunkPath: "M-14 0C-9-40 4-82 22-119L33-116C16-80 6-40 14 0Z",
  rings: [
    "M-11-14Q1-10 13-13",
    "M-8-28Q3-24 12-27",
    "M-5-42Q4-38 12-41",
    "M-2-56Q6-52 14-55",
    "M1-70Q8-66 16-69",
    "M5-84Q11-80 19-83",
    "M9-98Q15-94 23-97",
    "M14-112Q19-108 27-111",
  ],
  highlight: "M-9-4C-5-42 6-82 23-112",
  crown: { x: 28, y: -117 },
  fronds: buildFronds([
    { angle: 82, length: 46, droop: 0.16, width: 12.5, leaflets: 15, tone: "back" },
    { angle: -52, length: 62, droop: 0.3, width: 14, leaflets: 21, tone: "back" },
    { angle: 176, length: 63, droop: 0.28, width: 14, leaflets: 21, tone: "back" },
    { angle: 14, length: 68, droop: 0.26, width: 15, leaflets: 23, tone: "mid" },
    { angle: -85, length: 55, droop: 0.32, width: 13.5, leaflets: 19, tone: "mid" },
    { angle: -152, length: 66, droop: 0.26, width: 15, leaflets: 22, tone: "mid" },
    { angle: -18, length: 66, droop: 0.3, width: 15, leaflets: 22, tone: "light" },
    { angle: 46, length: 58, droop: 0.22, width: 14, leaflets: 19, tone: "light" },
    { angle: -118, length: 62, droop: 0.3, width: 14, leaflets: 21, tone: "light" },
    { angle: 132, length: 52, droop: 0.2, width: 13, leaflets: 17, tone: "light" },
    { angle: -32, length: 58, droop: 0.34, width: 13, leaflets: 19, tone: "light" },
  ]),
  nuts: [
    { cx: -3, cy: 3.2, r: 3.6 },
    { cx: 4.2, cy: 5, r: 3.2 },
    { cx: 0.2, cy: 8.6, r: 2.8 },
  ],
};

// Palmeira da direita: mais baixa, curva em S, copa mais aberta e caída,
// folhas mais curtas e espaçadas, com cachos de cocos diferentes.
export const PALM_RIGHT: PanelPalmGeometry = {
  trunkPath: "M-11 0C-9-36-14-72-30-102L-22-102C-6-72 2-36 11 0Z",
  rings: [
    "M-8-12Q1-9 9-12",
    "M-9-24Q0-21 8.5-24",
    "M-10-36Q-1-33 7.5-36",
    "M-11.5-48Q-2-45 6-48",
    "M-13-60Q-4-57 4.5-60",
    "M-15.5-72Q-7-69 2.5-72",
    "M-18.5-84Q-9.5-81 0-84",
    "M-22-94Q-12.5-91-3-94",
  ],
  highlight: "M6-4C0-40-5-72-20-98",
  crown: { x: -26, y: -102 },
  fronds: buildFronds([
    { angle: 62, length: 40, droop: 0.2, width: 11, leaflets: 14, tone: "back" },
    { angle: -110, length: 50, droop: 0.34, width: 12, leaflets: 16, tone: "back" },
    { angle: 154, length: 57, droop: 0.26, width: 13, leaflets: 18, tone: "back" },
    { angle: 10, length: 60, droop: 0.24, width: 13, leaflets: 19, tone: "mid" },
    { angle: -58, length: 55, droop: 0.3, width: 12.5, leaflets: 17, tone: "mid" },
    { angle: -150, length: 60, droop: 0.28, width: 13, leaflets: 18, tone: "mid" },
    { angle: -24, length: 62, droop: 0.32, width: 13.5, leaflets: 19, tone: "light" },
    { angle: 38, length: 50, droop: 0.22, width: 12, leaflets: 16, tone: "light" },
    { angle: -88, length: 46, droop: 0.34, width: 12, leaflets: 15, tone: "light" },
  ]),
  nuts: [
    { cx: -2.2, cy: 3, r: 3.2 },
    { cx: 3.4, cy: 2.4, r: 2.7 },
    { cx: -1, cy: 7, r: 2.5 },
    { cx: 3, cy: 6.4, r: 2.2 },
  ],
};

export const PANEL_PALM_GEOMETRIES = {
  left: PALM_LEFT,
  right: PALM_RIGHT,
} as const;
