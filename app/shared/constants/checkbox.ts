import type { CheckboxStyleOption } from "@shared/types";

export const CHECKBOX_OPTIONS: CheckboxStyleOption[] = [
  {
    id: "minimal",
    label: "Minimalista",
    description: "Linha fina, cantos suaves e foco na cor do tema",
    preview: "minimal",
  },
  {
    id: "rounded",
    label: "Arredondado",
    description: "Pílula cheia com bordas arredondadas e sombra leve",
    preview: "rounded",
  },
  {
    id: "bold",
    label: "Negrito",
    description: "Contorno espesso, destaque forte e marcação evidente",
    preview: "bold",
  },
];
