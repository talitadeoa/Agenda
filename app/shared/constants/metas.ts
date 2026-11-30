import type { MetaPeriod } from "@shared/types";

export interface MetaTextureOption {
  id: string;
  label: string;
}

export const META_TEXTURES: MetaTextureOption[] = [
  { id: "aurora", label: "Aurora" },
  { id: "sunset", label: "Pôr do sol" },
  { id: "ocean", label: "Oceano" },
  { id: "forest", label: "Floresta" },
  { id: "candy", label: "Doce" },
  { id: "ember", label: "Brasa" },
  { id: "lavender", label: "Lavanda" },
  { id: "midnight", label: "Meia-noite" },
];

export const DEFAULT_META_TEXTURE = META_TEXTURES[0].id;

export const META_PERIOD_OPTIONS: { value: MetaPeriod; label: string }[] = [
  { value: "week", label: "Semana" },
  { value: "month", label: "Mensal" },
  { value: "year", label: "Ano" },
  { value: "forever", label: "∞ Infinito" },
  { value: "custom", label: "Personalizado" },
];

export const META_MONTH_OPTIONS = [
  { value: 1, label: "Jan" },
  { value: 2, label: "Fev" },
  { value: 3, label: "Mar" },
  { value: 4, label: "Abr" },
  { value: 5, label: "Mai" },
  { value: 6, label: "Jun" },
  { value: 7, label: "Jul" },
  { value: 8, label: "Ago" },
  { value: 9, label: "Set" },
  { value: 10, label: "Out" },
  { value: 11, label: "Nov" },
  { value: 12, label: "Dez" },
] as const;

export function metaTextureClass(texture: string | undefined): string {
  const safe = META_TEXTURES.some((option) => option.id === texture)
    ? texture
    : DEFAULT_META_TEXTURE;
  return `meta-texture--${safe}`;
}
