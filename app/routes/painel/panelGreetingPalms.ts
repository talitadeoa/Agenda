// Geometria das palmeiras em primeiro plano da arte da saudação. Cada
// palmeira tem tronco, anéis, copa, folhagem e cocos próprios para não
// parecerem cópias espelhadas.
//
// - Tronco: curva central em Bézier cúbica + meia-largura por ponto de
//   controle. As bordas e os anéis saem da mesma curva, então os anéis
//   terminam exatamente na borda do tronco (e são recortados por clipPath).
// - Folha: nervura (stroke) + folíolos curvos em um único path preenchido,
//   com comprimento variando de forma determinística ao longo da nervura.

export type PanelPalmFrondTone = "back" | "mid" | "light";

export interface PanelPalmFrond {
  /** Contorno preenchido de todos os folíolos da folha. */
  d: string;
  /** Nervura central, desenhada como stroke. */
  spine: string;
  /** Sombra interna dos folíolos, no lado oposto à luz. */
  shade: string;
  /** Manchas escuras espalhadas pelos folíolos. */
  spots: string;
  /** Manchas claras de luz espalhadas pelos folíolos. */
  spotsLight: string;
  tone: PanelPalmFrondTone;
}

export interface PanelPalmNutDot {
  cx: number;
  cy: number;
  r: number;
  tone: "light" | "dark";
}

export interface PanelPalmNut {
  cx: number;
  cy: number;
  r: number;
  /** Bolinhas da casca: brilho superior e poros escuros. */
  dots: PanelPalmNutDot[];
}

export interface PanelPalmGeometry {
  trunkPath: string;
  rings: string[];
  highlight: string;
  crown: { x: number; y: number };
  fronds: PanelPalmFrond[];
  nuts: PanelPalmNut[];
}

interface Point {
  x: number;
  y: number;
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

interface TrunkSpec {
  /** Curva central: base → topo, com dois pontos de controle. */
  center: [Point, Point, Point, Point];
  /** Meia-largura correspondente a cada ponto de controle. */
  halfWidths: [number, number, number, number];
  /** Parâmetros (0..1) onde nascem os anéis do tronco. */
  ringTs: number[];
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function point(x: number, y: number): string {
  return `${round(x)} ${round(y)}`;
}

// Manchas são pequenas e orgânicas; uma casa decimal basta e enxuga o path.
function point1(x: number, y: number): string {
  const round1 = (value: number) => Math.round(value * 10) / 10;
  return `${round1(x)} ${round1(y)}`;
}

function cubicPoint(
  p0: Point,
  p1: Point,
  p2: Point,
  p3: Point,
  t: number,
): Point {
  const inv = 1 - t;
  const a = inv * inv * inv;
  const b = 3 * inv * inv * t;
  const c = 3 * inv * t * t;
  const d = t * t * t;
  return {
    x: a * p0.x + b * p1.x + c * p2.x + d * p3.x,
    y: a * p0.y + b * p1.y + c * p2.y + d * p3.y,
  };
}

function buildTrunk(spec: TrunkSpec): Pick<
  PanelPalmGeometry,
  "trunkPath" | "rings" | "highlight"
> {
  const [p0, p1, p2, p3] = spec.center;
  const [w0, w1, w2, w3] = spec.halfWidths;
  const left = (p: Point, w: number) => ({ x: p.x - w, y: p.y });
  const right = (p: Point, w: number) => ({ x: p.x + w, y: p.y });

  const l0 = left(p0, w0);
  const l1 = left(p1, w1);
  const l2 = left(p2, w2);
  const l3 = left(p3, w3);
  const r0 = right(p0, w0);
  const r1 = right(p1, w1);
  const r2 = right(p2, w2);
  const r3 = right(p3, w3);

  const trunkPath =
    `M${point(l0.x, l0.y)}` +
    `C${point(l1.x, l1.y)} ${point(l2.x, l2.y)} ${point(l3.x, l3.y)}` +
    `L${point(r3.x, r3.y)}` +
    `C${point(r2.x, r2.y)} ${point(r1.x, r1.y)} ${point(r0.x, r0.y)}Z`;

  const rings = spec.ringTs.map((t) => {
    const center = cubicPoint(p0, p1, p2, p3, t);
    // A meia-largura segue a mesma curva cúbica dos pontos de controle das
    // bordas; assim cada anel termina exatamente sobre o contorno do tronco.
    const halfWidth = cubicPoint(
      { x: w0, y: 0 },
      { x: w1, y: 0 },
      { x: w2, y: 0 },
      { x: w3, y: 0 },
      t,
    ).x;
    const lx = center.x - halfWidth;
    const rx = center.x + halfWidth;
    // Arco suave para baixo (volume do cilindro); o clipPath do tronco ainda
    // recorta qualquer fração de traço que encoste na borda.
    const sag = halfWidth * 0.34;
    return (
      `M${point(lx, center.y)}` +
      `Q${point(center.x, center.y + sag * 2)} ${point(rx, center.y)}`
    );
  });

  const h0 = left(p0, w0 * 0.42);
  const h1 = left(p1, w1 * 0.42);
  const h2 = left(p2, w2 * 0.42);
  const h3 = left(p3, w3 * 0.42);
  const highlight =
    `M${point(h0.x, h0.y)}` +
    `C${point(h1.x, h1.y)} ${point(h2.x, h2.y)} ${point(h3.x, h3.y)}`;

  return { trunkPath, rings, highlight };
}

// Pseudo-aleatório determinístico: as manchas variam por folíolo e por folha,
// mas o desenho é sempre o mesmo entre renderizações.
function seeded(seed: number): number {
  const value = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return value - Math.floor(value);
}

// Blob orgânico fechado (4 quadráticas) alongado no eixo do folíolo.
function buildBlob(
  cx: number,
  cy: number,
  axisX: number,
  axisY: number,
  along: number,
  across: number,
  r1: number,
  r2: number,
  r3: number,
  r4: number,
): string {
  const perpX = -axisY;
  const perpY = axisX;
  const a1 = along * (0.85 + 0.25 * r1);
  const b1 = across * (0.82 + 0.3 * r2);
  const a2 = along * (0.75 + 0.35 * r3);
  const b2 = across * (0.82 + 0.3 * r4);
  const p1 = { x: cx + axisX * a1, y: cy + axisY * a1 };
  const p2 = { x: cx + perpX * b1, y: cy + perpY * b1 };
  const p3 = { x: cx - axisX * a2, y: cy - axisY * a2 };
  const p4 = { x: cx - perpX * b2, y: cy - perpY * b2 };
  const k1 = 0.72 + 0.16 * r2;
  const k2 = 0.72 + 0.16 * r3;
  const k3 = 0.72 + 0.16 * r4;
  const k4 = 0.72 + 0.16 * r1;
  const c12 = {
    x: cx + axisX * a1 + perpX * b1 * k1,
    y: cy + axisY * a1 + perpY * b1 * k1,
  };
  const c23 = {
    x: cx + perpX * b1 - axisX * a2 * k2,
    y: cy + perpY * b1 - axisY * a2 * k2,
  };
  const c34 = {
    x: cx - axisX * a2 - perpX * b2 * k3,
    y: cy - axisY * a2 - perpY * b2 * k3,
  };
  const c41 = {
    x: cx - perpX * b2 + axisX * a1 * k4,
    y: cy - perpY * b2 + axisY * a1 * k4,
  };
  return (
    `M${point1(p1.x, p1.y)}Q${point1(c12.x, c12.y)} ${point1(p2.x, p2.y)}` +
    `Q${point1(c23.x, c23.y)} ${point1(p3.x, p3.y)}` +
    `Q${point1(c34.x, c34.y)} ${point1(p4.x, p4.y)}` +
    `Q${point1(c41.x, c41.y)} ${point1(p1.x, p1.y)}Z`
  );
}

function buildNut(cx: number, cy: number, r: number): PanelPalmNut {
  return {
    cx,
    cy,
    r,
    dots: [
      { cx: cx - r * 0.34, cy: cy - r * 0.34, r: r * 0.2, tone: "light" },
      { cx: cx - r * 0.08, cy: cy - r * 0.06, r: r * 0.15, tone: "dark" },
      { cx: cx + r * 0.24, cy: cy - r * 0.18, r: r * 0.13, tone: "dark" },
      { cx: cx + r * 0.08, cy: cy + r * 0.22, r: r * 0.12, tone: "dark" },
    ],
  };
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
    y: dirY * length * 0.52 - length * 0.17,
  };
  const p2 = {
    x: dirX * length,
    y: dirY * length + spec.droop * length,
  };

  const at = (t: number): Point => {
    const inv = 1 - t;
    return {
      x: inv * inv * p0.x + 2 * inv * t * p1.x + t * t * p2.x,
      y: inv * inv * p0.y + 2 * inv * t * p1.y + t * t * p2.y,
    };
  };
  const tangent = (t: number): Point => {
    const tx = 2 * (1 - t) * (p1.x - p0.x) + 2 * t * (p2.x - p1.x);
    const ty = 2 * (1 - t) * (p1.y - p0.y) + 2 * t * (p2.y - p1.y);
    const mag = Math.hypot(tx, ty) || 1;
    return { x: tx / mag, y: ty / mag };
  };

  const leaflets: string[] = [];
  const shades: string[] = [];
  const spots: string[] = [];
  const spotsLight: string[] = [];
  const spotSalt = spec.angle * 0.17 + spec.length * 0.31 + spec.droop * 11;
  for (let index = 1; index <= spec.leaflets; index += 1) {
    const t = index / (spec.leaflets + 1);
    const base = at(t);
    const tan = tangent(t);
    const normal = { x: -tan.y, y: tan.x };
    // Perfil do folíolo: curto na base e na ponta, máximo no terço médio.
    const profile =
      Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.94 + 0.03)), 0.7) *
      (1 - 0.38 * t);
    const halfBase = length * 0.019;

    for (const side of [1, -1]) {
      // Variação determinística por folíolo evita o aspecto de pente.
      const variation =
        1 +
        0.11 * Math.sin(index * 1.41 + (side > 0 ? 0 : 1.3)) +
        0.04 * Math.sin(index * 2.7 + side);
      const leafLength = spec.width * profile * variation;

      // Eixo do folíolo: sai para o lado da nervura, inclinado para a ponta
      // da folha; a gravidade puxa a ponta para baixo.
      let ax = normal.x * side * 0.92 + tan.x * 0.58;
      let ay = normal.y * side * 0.92 + tan.y * 0.58 + 0.16;
      const mag = Math.hypot(ax, ay) || 1;
      ax /= mag;
      ay /= mag;

      const tipX =
        base.x + ax * leafLength * 0.86 + tan.x * leafLength * 0.16;
      const tipY =
        base.y +
        ay * leafLength * 0.86 +
        tan.y * leafLength * 0.16 +
        leafLength * 0.2;

      // Controles deslocados para os dois lados do eixo formam uma lâmina
      // lanceolada e curva, mais larga no terço médio.
      const blade = leafLength * 0.17;
      const nx = -ay;
      const ny = ax;
      const midX = base.x + ax * leafLength * 0.55 + tan.x * leafLength * 0.05;
      const midY =
        base.y +
        ay * leafLength * 0.55 +
        tan.y * leafLength * 0.05 -
        leafLength * 0.05;
      const c1x = midX + nx * blade;
      const c1y = midY + ny * blade;
      const c2x = midX - nx * blade;
      const c2y = midY - ny * blade;

      const rootX = base.x - tan.x * halfBase;
      const rootY = base.y - tan.y * halfBase;
      const frontX = base.x + tan.x * halfBase;
      const frontY = base.y + tan.y * halfBase;

      leaflets.push(
        `M${point(rootX, rootY)}Q${point(c1x, c1y)} ${point(tipX, tipY)}` +
          `Q${point(c2x, c2y)} ${point(frontX, frontY)}Z`,
      );

      // Sombra na metade do folíolo voltada para baixo/direita (luz vem de
      // cima/esquerda): crescente entre a borda e o eixo da lâmina.
      const c1Shadow = c1x * 0.35 + c1y > c2x * 0.35 + c2y;
      const lowX = c1Shadow ? c1x : c2x;
      const lowY = c1Shadow ? c1y : c2y;
      const highX = c1Shadow ? c2x : c1x;
      const highY = c1Shadow ? c2y : c1y;
      const innerX = lowX + (highX - lowX) * 0.58;
      const innerY = lowY + (highY - lowY) * 0.58;
      shades.push(
        `M${point(rootX, rootY)}Q${point(lowX, lowY)} ${point(tipX, tipY)}` +
          `Q${point(innerX, innerY)} ${point(base.x, base.y)}Z`,
      );

      // Manchas: só em folíolos com largura suficiente, distribuídas de forma
      // determinística. O centro sai da linha média real da lâmina (quadrática
      // base → controle mid → ponta), então o blob nunca vaza do folíolo.
      if (leafLength > length * 0.09 && leafLength > 4.5) {
        const sideSeed = side > 0 ? 1.7 : 4.3;
        const baseSeed = index * 1.37 + sideSeed + spotSalt;
        const darkRoll = seeded(baseSeed + 0.3);
        const lightRoll = seeded(baseSeed + 8.6);
        const makeBlob = (roll: number) => {
          const s = 0.34 + 0.28 * roll;
          const inv = 1 - s;
          const cx = inv * inv * base.x + 2 * inv * s * midX + s * s * tipX;
          const cy = inv * inv * base.y + 2 * inv * s * midY + s * s * tipY;
          const tx = 2 * inv * (midX - base.x) + 2 * s * (tipX - midX);
          const ty = 2 * inv * (midY - base.y) + 2 * s * (tipY - midY);
          const tLen = Math.hypot(tx, ty) || 1;
          const axisX = tx / tLen;
          const axisY = ty / tLen;
          const shift =
            (seeded(baseSeed + roll * 17.1) - 0.5) * 0.016 * leafLength;
          const centerX = cx - axisY * shift;
          const centerY = cy + axisX * shift;
          const along = leafLength * (0.06 + 0.03 * roll);
          const across =
            leafLength * (0.024 + 0.014 * seeded(baseSeed + roll * 9.7));
          return buildBlob(
            centerX,
            centerY,
            axisX,
            axisY,
            along,
            across,
            seeded(baseSeed + roll * 3.1 + 1.1),
            seeded(baseSeed + roll * 5.3 + 2.2),
            seeded(baseSeed + roll * 7.7 + 3.3),
            seeded(baseSeed + roll * 11.9 + 4.4),
          );
        };
        if (darkRoll < 0.3) {
          const roll = darkRoll / 0.3;
          spots.push(makeBlob(roll));
        } else if (lightRoll < 0.22) {
          const roll = lightRoll / 0.22;
          spotsLight.push(makeBlob(roll));
        }
      }
    }
  }

  return {
    d: leaflets.join(""),
    spine: `M${point(p0.x, p0.y)}Q${point(p1.x, p1.y)} ${point(p2.x, p2.y)}`,
    shade: shades.join(""),
    spots: spots.join(""),
    spotsLight: spotsLight.join(""),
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

const leftTrunk = buildTrunk({
  center: [
    { x: 0, y: 0 },
    { x: -5, y: -62 },
    { x: 14, y: -132 },
    { x: 42, y: -182 },
  ],
  halfWidths: [10.2, 8.4, 6.2, 4.2],
  ringTs: [0.07, 0.145, 0.22, 0.3, 0.38, 0.46, 0.54, 0.62, 0.7, 0.79, 0.87, 0.94],
});

const rightTrunk = buildTrunk({
  center: [
    { x: 0, y: 0 },
    { x: 6, y: -78 },
    { x: -20, y: -162 },
    { x: -48, y: -240 },
  ],
  halfWidths: [8.4, 7, 5.3, 3.4],
  ringTs: [0.06, 0.14, 0.23, 0.31, 0.4, 0.49, 0.58, 0.67, 0.76, 0.85, 0.93],
});

// Palmeira da esquerda: alta, majestosa, inclinada para dentro do quadro,
// copa cheia com folhas longas e bem cheias.
export const PALM_LEFT: PanelPalmGeometry = {
  ...leftTrunk,
  crown: { x: 42, y: -182 },
  fronds: buildFronds([
    { angle: 82, length: 48, droop: 0.16, width: 17, leaflets: 19, tone: "back" },
    { angle: -52, length: 64, droop: 0.3, width: 19.5, leaflets: 25, tone: "back" },
    { angle: 176, length: 65, droop: 0.28, width: 19.5, leaflets: 25, tone: "back" },
    { angle: 14, length: 70, droop: 0.26, width: 21, leaflets: 28, tone: "mid" },
    { angle: -85, length: 57, droop: 0.32, width: 19, leaflets: 23, tone: "mid" },
    { angle: -152, length: 68, droop: 0.26, width: 20.5, leaflets: 26, tone: "mid" },
    { angle: -18, length: 68, droop: 0.3, width: 21, leaflets: 27, tone: "light" },
    { angle: 46, length: 60, droop: 0.22, width: 19, leaflets: 23, tone: "light" },
    { angle: -118, length: 64, droop: 0.3, width: 20, leaflets: 25, tone: "light" },
    { angle: 132, length: 54, droop: 0.2, width: 17.5, leaflets: 20, tone: "light" },
    { angle: -32, length: 60, droop: 0.34, width: 18, leaflets: 23, tone: "light" },
  ]),
  nuts: [buildNut(-3, 3.2, 3.6), buildNut(4.2, 5, 3.2), buildNut(0.2, 8.6, 2.8)],
};

// Palmeira da direita: mais baixa, curvada em S, copa mais aberta e caída,
// folhas mais curtas e mais espaçadas.
export const PALM_RIGHT: PanelPalmGeometry = {
  ...rightTrunk,
  crown: { x: -48, y: -240 },
  fronds: buildFronds([
    { angle: 62, length: 42, droop: 0.2, width: 15, leaflets: 15, tone: "back" },
    { angle: -110, length: 52, droop: 0.34, width: 16.5, leaflets: 17, tone: "back" },
    { angle: 154, length: 59, droop: 0.26, width: 17.5, leaflets: 20, tone: "back" },
    { angle: 10, length: 62, droop: 0.24, width: 18, leaflets: 21, tone: "mid" },
    { angle: -58, length: 57, droop: 0.3, width: 17.5, leaflets: 19, tone: "mid" },
    { angle: -150, length: 62, droop: 0.28, width: 18, leaflets: 20, tone: "mid" },
    { angle: -24, length: 64, droop: 0.32, width: 18.5, leaflets: 21, tone: "light" },
    { angle: 38, length: 52, droop: 0.22, width: 16.5, leaflets: 18, tone: "light" },
    { angle: -88, length: 48, droop: 0.34, width: 16.5, leaflets: 17, tone: "light" },
  ]),
  nuts: [
    buildNut(-2.2, 3, 3.2),
    buildNut(3.4, 2.4, 2.7),
    buildNut(-1, 7, 2.5),
    buildNut(3, 6.4, 2.2),
  ],
};
