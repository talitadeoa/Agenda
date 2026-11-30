/**
 * Carregamento sob demanda do catálogo de emojis.
 *
 * O arquivo `@shared/constants/emojiCatalog` é grande (~2 mil emojis) e só é
 * necessário quando o seletor abre. O import dinâmico mantém o bundle inicial
 * magro; o cache garante um único fetch por sessão.
 */

import type { EmojiGroup } from "@shared/constants/emojiCatalog";

let catalogPromise: Promise<EmojiGroup[]> | null = null;

export function loadEmojiGroups(): Promise<EmojiGroup[]> {
  if (!catalogPromise) {
    catalogPromise = import("@shared/constants/emojiCatalog").then(
      (module) => module.EMOJI_GROUPS,
    );
  }
  return catalogPromise;
}

/** Apenas para testes: descarta o cache do import dinâmico. */
export function resetEmojiCatalogCache(): void {
  catalogPromise = null;
}
