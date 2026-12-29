/**
 * Estado inicial do seletor de emoji do menu do usuário.
 *
 * Fica em `shared/constants` porque é dado puro (sem React e sem
 * infraestrutura) e é consumido tanto pelo store da feature quanto pelos
 * testes de contrato.
 */

/** Quantos emojis recentes aparecem na linha "Últimos usados". */
export const EMOJI_RECENTS_LIMIT = 12;

/** Tamanho máximo da nota opcional do dia. */
export const DAY_MOOD_NOTE_MAX_LENGTH = 280;

/** Emoji exibido no humor quando o dia ainda não tem um escolhido. */
export const DAY_MOOD_EMPTY_EMOJI = "🙂";

/**
 * Grupos do catálogo (`emojiCatalog.ts`) na ordem exibida no seletor. O
 * catálogo completo é carregado sob demanda (dynamic import); estes são só
 * atalhos de navegação.
 */
export const EMOJI_PICKER_GROUPS = [
  { key: "smileys", label: "Carinhas", icon: "😀" },
  { key: "people", label: "Pessoas", icon: "🧑" },
  { key: "animals", label: "Animais", icon: "🐻" },
  { key: "food", label: "Comidas", icon: "🍔" },
  { key: "travel", label: "Viagens", icon: "✈️" },
  { key: "activities", label: "Atividades", icon: "⚽" },
  { key: "objects", label: "Objetos", icon: "💡" },
  { key: "symbols", label: "Símbolos", icon: "❤️" },
  { key: "flags", label: "Bandeiras", icon: "🏳️" },
] as const;
