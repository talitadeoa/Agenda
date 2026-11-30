import { useEffect, useMemo, useState } from "react";
import { EMOJI_PICKER_GROUPS } from "@shared/constants/emojiUsage";
import {
  filterEmojiGroups,
  resolveRecentEmojis,
  type EmojiCatalogGroup,
} from "@shared/utils/emojiCatalog";
import { loadEmojiGroups } from "@shared/utils/emojiCatalogLoader";

type EmojiGroupKey = (typeof EMOJI_PICKER_GROUPS)[number]["key"];

export interface EmojiPickerProps {
  selectedEmoji: string;
  onSelect: (emoji: string) => void;
  recentEmojis?: string[];
  /** Fecha o seletor logo após escolher (útil no toque do mobile). */
  closeOnSelect?: boolean;
  onRequestClose?: () => void;
}

const ALL_GROUPS_KEY = "todos" as const;
type ActiveGroupKey = EmojiGroupKey | typeof ALL_GROUPS_KEY;

export function EmojiPicker({
  selectedEmoji,
  onSelect,
  recentEmojis = [],
  closeOnSelect = false,
  onRequestClose,
}: EmojiPickerProps) {
  const [groups, setGroups] = useState<EmojiCatalogGroup[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [query, setQuery] = useState("");
  const [activeGroup, setActiveGroup] = useState<ActiveGroupKey>("smileys");

  useEffect(() => {
    let active = true;

    loadEmojiGroups()
      .then((loaded) => {
        if (!active) return;
        setGroups(loaded);
      })
      .catch((error) => {
        console.error("Error loading emoji catalog:", error);
        if (active) setLoadError(true);
      });

    return () => {
      active = false;
    };
  }, []);

  const recentEntries = useMemo(
    () => (groups ? resolveRecentEmojis(recentEmojis, groups, 14) : []),
    [groups, recentEmojis],
  );

  const trimmedQuery = query.trim();
  const filteredGroups = useMemo(
    () => (groups ? filterEmojiGroups(groups, trimmedQuery) : []),
    [groups, trimmedQuery],
  );

  const visibleEmojis = useMemo(() => {
    if (!groups) return [];
    if (trimmedQuery) return filteredGroups.flatMap((group) => group.emojis);
    const group =
      filteredGroups.find((item) => item.key === activeGroup) ??
      filteredGroups[0];
    return group ? group.emojis : [];
  }, [activeGroup, filteredGroups, groups, trimmedQuery]);

  const handleSelect = (emoji: string) => {
    onSelect(emoji);
    if (closeOnSelect) onRequestClose?.();
  };

  return (
    <div className="emoji-picker">
      <div className="emoji-picker-search">
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden
        >
          <circle cx="11" cy="11" r="7" />
          <line x1="16.65" y1="16.65" x2="21" y2="21" />
        </svg>
        <input
          type="search"
          className="emoji-picker-search-input"
          placeholder="Buscar emoji (ex.: feliz, café, lua)"
          aria-label="Buscar emoji"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        {query.length > 0 && (
          <button
            type="button"
            className="emoji-picker-search-clear"
            onClick={() => setQuery("")}
            aria-label="Limpar busca"
            title="Limpar busca"
          >
            ×
          </button>
        )}
      </div>

      {recentEntries.length > 0 && !trimmedQuery && (
        <div className="emoji-picker-recents">
          <span className="emoji-picker-section-label">Últimos usados</span>
          <div className="emoji-picker-recents-row">
            {recentEntries.map((entry) => (
              <button
                key={`recent-${entry.emoji}`}
                type="button"
                className={`emoji-picker-cell ${selectedEmoji === entry.emoji ? "is-selected" : ""}`}
                onClick={() => handleSelect(entry.emoji)}
                title={entry.label}
                aria-label={entry.label}
                aria-pressed={selectedEmoji === entry.emoji}
              >
                {entry.emoji}
              </button>
            ))}
          </div>
        </div>
      )}

      {!trimmedQuery && (
        <div className="emoji-picker-groups" role="group" aria-label="Categorias de emojis">
          {EMOJI_PICKER_GROUPS.map((group) => (
            <button
              key={group.key}
              type="button"
              aria-pressed={activeGroup === group.key}
              className={`emoji-picker-group ${activeGroup === group.key ? "is-active" : ""}`}
              onClick={() => setActiveGroup(group.key)}
              title={group.label}
              aria-label={group.label}
            >
              <span aria-hidden>{group.icon}</span>
            </button>
          ))}
        </div>
      )}

      {loadError ? (
        <p className="emoji-picker-status">
          Não foi possível carregar os emojis.
        </p>
      ) : !groups ? (
        <p className="emoji-picker-status">Carregando emojis…</p>
      ) : visibleEmojis.length === 0 ? (
        <p className="emoji-picker-status">Nenhum emoji encontrado.</p>
      ) : (
        <div className="emoji-picker-grid" role="group" aria-label="Emojis">
          {visibleEmojis.map((entry) => (
            <button
              key={`${entry.emoji}-${entry.label}`}
              type="button"
              aria-pressed={selectedEmoji === entry.emoji}
              className={`emoji-picker-cell ${selectedEmoji === entry.emoji ? "is-selected" : ""}`}
              onClick={() => handleSelect(entry.emoji)}
              title={entry.label}
              aria-label={entry.label}
            >
              {entry.emoji}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
