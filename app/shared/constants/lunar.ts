import type { MainMoonPhase, MoonStage } from "@shared/types";

// Zodiac Data
export const zodiacSymbols = [
  "♈", "♉", "♊", "♋", "♌", "♍", "♎", "♏", "♐", "♑", "♒", "♓",
];

export const zodiacNames = [
  "Áries", "Touro", "Gêmeos", "Câncer", "Leão", "Virgem",
  "Libra", "Escorpião", "Sagitário", "Capricórnio", "Aquário", "Peixes",
];

// Moon Phase Labels
export const phaseLabels: Record<MoonStage, string> = {
  "new": "Lua Nova",
  "waxing-crescent": "Crescente",
  "first-quarter": "Quarto Crescente",
  "waxing-gibbous": "Crescente Gibosa",
  "full": "Lua Cheia",
  "waning-gibbous": "Minguante Gibosa",
  "last-quarter": "Quarto Minguante",
  "waning-crescent": "Lua Minguante",
};

// Moon Phase Emojis
export const emojiByStage: Record<MoonStage, string> = {
  "new": "🌑",
  "waxing-crescent": "🌒",
  "first-quarter": "🌓",
  "waxing-gibbous": "🌔",
  "full": "🌕",
  "waning-gibbous": "🌖",
  "last-quarter": "🌗",
  "waning-crescent": "🌘",
};

// The 4 principal phases, with the intermediate stages folded into the nearest principal phase.
export const MAIN_MOON_PHASES: MainMoonPhase[] = ["nova", "crescente", "cheia", "minguante"];

export const mainPhaseLabels: Record<MainMoonPhase, string> = {
  nova: "Lua Nova",
  crescente: "Quarto Crescente",
  cheia: "Lua Cheia",
  minguante: "Quarto Minguante",
};

// Compact labels for chart axes, where the full names do not fit.
export const mainPhaseShortLabels: Record<MainMoonPhase, string> = {
  nova: "Nova",
  crescente: "Cresc.",
  cheia: "Cheia",
  minguante: "Mingu.",
};

export const mainPhaseEmoji: Record<MainMoonPhase, string> = {
  nova: "🌑",
  crescente: "🌓",
  cheia: "🌕",
  minguante: "🌗",
};

export const mainPhaseByStage: Record<MoonStage, MainMoonPhase> = {
  "new": "nova",
  "waxing-crescent": "crescente",
  "first-quarter": "crescente",
  "waxing-gibbous": "crescente",
  "full": "cheia",
  "waning-gibbous": "minguante",
  "last-quarter": "minguante",
  "waning-crescent": "minguante",
};
