import type { Project } from "@shared/types";

/**
 * Cor de área do projeto: reaproveita as seis cores derivadas dos tokens de
 * acento (a mesma paleta do Time blocking), sem hex novo por tema.
 */
export const PROJECT_COLOR_OPTIONS: Array<{
  color: Project["color"];
  label: string;
}> = [
  { color: 0, label: "Turquesa" },
  { color: 1, label: "Ciano" },
  { color: 2, label: "Violeta" },
  { color: 3, label: "Rosa" },
  { color: 4, label: "Aqua" },
  { color: 5, label: "Ameixa" },
];

export const PROJECT_COLOR_LABELS: Record<Project["color"], string> = {
  0: "Turquesa",
  1: "Ciano",
  2: "Violeta",
  3: "Rosa",
  4: "Aqua",
  5: "Ameixa",
};
