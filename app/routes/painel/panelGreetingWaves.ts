export interface PanelWaveRow {
  name: "far" | "mid" | "near";
  line: string;
  band: string;
  /** Período completo da onda em unidades do viewBox (um ciclo Q/T). */
  period: number;
}

interface PanelWaveSpec {
  name: PanelWaveRow["name"];
  baseline: number;
  crestLift: number;
  halfPeriod: number;
  phase: number;
  bandBottom: number;
}

// As ondas precisam cobrir a largura de referência (420) mais um período de
// deslocamento para cada lado, para o loop ser contínuo em qualquer direção.
const EXTENT_LEFT = -180;
const EXTENT_RIGHT = 600;

const WAVE_SPECS: PanelWaveSpec[] = [
  {
    name: "far",
    baseline: 135,
    crestLift: 4,
    halfPeriod: 40,
    phase: 0,
    bandBottom: 162,
  },
  {
    name: "mid",
    baseline: 142,
    crestLift: 4,
    halfPeriod: 30,
    phase: -5,
    bandBottom: 164,
  },
  {
    name: "near",
    baseline: 149,
    crestLift: 4,
    halfPeriod: 35,
    phase: -2.5,
    bandBottom: 166,
  },
];

function formatCoordinate(value: number): string {
  return Number.isInteger(value)
    ? String(value)
    : String(Math.round(value * 10) / 10);
}

function buildWaveRow(spec: PanelWaveSpec): PanelWaveRow {
  const { baseline, crestLift, halfPeriod, phase } = spec;
  const fullPeriod = halfPeriod * 2;
  // Primeiro centro de crista à esquerda da área estendida, mantendo a fase.
  const firstCrestCenter =
    phase -
    fullPeriod *
      Math.ceil((phase - halfPeriod / 2 - EXTENT_LEFT) / fullPeriod);
  const startX = firstCrestCenter - halfPeriod / 2;
  const firstEndX = firstCrestCenter + halfPeriod / 2;
  let line = `M${formatCoordinate(startX)} ${baseline}Q${formatCoordinate(firstCrestCenter)} ${baseline - crestLift} ${formatCoordinate(firstEndX)} ${baseline}`;
  let x = firstEndX;
  while (x < EXTENT_RIGHT) {
    x += halfPeriod;
    line += `T${formatCoordinate(x)} ${baseline}`;
  }

  return {
    name: spec.name,
    line,
    band: `${line}V${spec.bandBottom}H${formatCoordinate(startX)}Z`,
    period: fullPeriod,
  };
}

export const PANEL_WAVE_ROWS: readonly PanelWaveRow[] =
  WAVE_SPECS.map(buildWaveRow);
