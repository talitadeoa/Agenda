// Geometria das palmeiras em primeiro plano da arte da saudação. Os dados são
// gerados uma vez em tempo de módulo: folha = nervura (stroke) + folíolos
// (um único path preenchido), com curvatura e gravidade proporcionais ao
// comprimento para a copa parecer natural em qualquer ângulo.

export interface PanelPalmFrond {
  /** Contorno preenchido de todos os folíolos da folha. */
  d: string;
  /** Nervura central, desenhada como stroke. */
  spine: string;
  light: boolean;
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
  light: boolean;
}

export const PALM_CROWN = { x: 11, y: -116 } as const;

// Tronco grosso em primeiro plano, curvado para dentro do quadro e afinando
// em direção à copa.
export const PALM_TRUNK_PATH =
  "M-11 0C-7-37 0-77 6-116L15-114C9-76 4-37 11 0Z";

// Anéis do tronco: arcos finos acompanhando a seção em alturas diferentes.
export const PALM_TRUNK_RINGS = [
  "M-8.5-14Q1.5-10 11-13",
  "M-6.5-30Q2-26 10.5-29",
  "M-4.5-46Q2.5-42 10-45",
  "M-2.5-62Q3.5-58 9.5-61",
  "M-0.5-78Q4.5-74 9.5-77",
  "M2-94Q6-90.5 11.5-93",
  "M5-110Q8-107.5 14-109",
];

export const PALM_TRUNK_HIGHLIGHT =
  "M-7-4C-4-38 2-77 8-110";

const FROND_SPECS: FrondSpec[] = [
  { angle: -20, length: 58, droop: 0.26, width: 14, leaflets: 19, light: true },
  { angle: 12, length: 60, droop: 0.22, width: 14, leaflets: 20, light: false },
  { angle: 48, length: 50, droop: 0.18, width: 12.5, leaflets: 16, light: true },
  { angle: -60, length: 54, droop: 0.28, width: 13, leaflets: 18, light: false },
  { angle: -92, length: 46, droop: 0.3, width: 12.5, leaflets: 16, light: true },
  { angle: -124, length: 55, droop: 0.28, width: 13, leaflets: 18, light: false },
  { angle: -162, length: 57, droop: 0.24, width: 14, leaflets: 19, light: true },
  { angle: 146, length: 46, droop: 0.18, width: 12.5, leaflets: 16, light: false },
];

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
    const leafLength = spec.width * profile;
    const halfBase = length * 0.018;

    for (const side of [1, -1]) {
      // Inclina o folíolo para a ponta da folha e deixa a gravidade cair.
      let vx = normal.x * side + tan.x * 0.5;
      let vy = normal.y * side + tan.y * 0.5 + 0.18;
      const mag = Math.hypot(vx, vy) || 1;
      vx /= mag;
      vy /= mag;

      const ax = base.x - tan.x * halfBase;
      const ay = base.y - tan.y * halfBase;
      const bx = base.x + tan.x * halfBase;
      const by = base.y + tan.y * halfBase;
      const tx = base.x + vx * leafLength;
      const ty = base.y + vy * leafLength;
      const cx = base.x + vx * leafLength * 0.58;
      const cy = base.y + vy * leafLength * 0.58;

      leaflets.push(
        `M${point(ax, ay)}Q${point(cx, cy)} ${point(tx, ty)}` +
          `Q${point(cx, cy)} ${point(bx, by)}Z`,
      );
    }
  }

  return {
    d: leaflets.join(""),
    spine: `M${point(p0.x, p0.y)}Q${point(p1.x, p1.y)} ${point(p2.x, p2.y)}`,
    light: spec.light,
  };
}

export const PALM_FRONDS: PanelPalmFrond[] = FROND_SPECS.map(buildPalmFrond);
