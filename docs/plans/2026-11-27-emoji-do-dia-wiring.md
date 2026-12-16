# Prompt: religar o "emoji do dia" (wiring) em outra sessão
<!-- docs-lint: allow-missing-paths: plano historico; cita arquivos de outro estado do repo. -->

Contexto: o recurso do seletor de emoji do dia foi implementado, mas **só os
arquivos novos** foram commitados. As edições em arquivos existentes (o
"wiring") se perderam. Este documento lista tudo que precisa ser refeito, na
ordem, com o conteúdo exato.

## Estado atual

Commitado em `origin/fix/welcome-notes-duplicadas-2` (base `470d2f0` =
`origin/master`):

- `da59766` — docs da migração (bloco 6 em `docs/MIGRATIONS_SUPABASE.md`)
- `86e8a20` — arquivos novos do emoji:
  - `app/api/dayEmoji.ts`
  - `app/components/EmojiPicker/{EmojiPicker,EmojiPickerModal,index}` (tsx/ts)
  - `app/components/StatisticsView/DayEmojiStatsSection.tsx`
  - `app/features/dayEmoji/**` (domain, hooks, store: state/actions/reducer/selectors/context/index)
  - `app/features/stats/hooks/useDayEmojiStats.ts`
  - `app/shared/constants/{emojiCatalog,emojiUsage}.ts`
  - `app/shared/utils/{emojiCatalog,emojiCatalogLoader,emojiSearch}.ts`
  - `data/day_emoji_migration.sql`
  - `tests/day-emoji.test.js`
- `42e5d2a` — merge do bloco de migração

Recuperar esses arquivos em qualquer branch:
```bash
git checkout 42e5d2a -- \
  app/api/dayEmoji.ts \
  app/components/EmojiPicker \
  app/components/StatisticsView/DayEmojiStatsSection.tsx \
  app/features/dayEmoji \
  app/features/stats/hooks/useDayEmojiStats.ts \
  app/shared/constants/emojiCatalog.ts \
  app/shared/constants/emojiUsage.ts \
  app/shared/utils/emojiCatalog.ts \
  app/shared/utils/emojiCatalogLoader.ts \
  app/shared/utils/emojiSearch.ts \
  data/day_emoji_migration.sql \
  tests/day-emoji.test.js
```

Existe um worktree com o wiring já reaplicado (tsc limpo, mas testes/build não
rodados): `/private/tmp/emoji-wt` na branch `feat/emoji-do-dia` (base
`origin/master`). Se ele existir, dá pra continuar de lá em vez de refazer.

## Wiring a refazer (arquivos existentes)

1. `app/shared/types/index.ts` — depois de `TagSuggestion`:
```ts
export interface DayEmoji {
  id: string; date: string; emoji: string; note: string; updatedAt: string;
}
export interface DayEmojiHistoryEntry {
  id: string; date: string; emoji: string; note: string; selectedAt: string;
}
```

2. `app/shared/utils/validation.ts` — importar `DayEmoji`,
   `DayEmojiHistoryEntry`, `DAY_EMOJI_NOTE_MAX_LENGTH`; adicionar ao final
   `sanitizeDayEmoji` e `sanitizeDayEmojiHistoryEntry` (id via `isValidUuid` +
   `generateId`, data só `YYYY-MM-DD`, nota via `stripHtml` truncada,
   timestamps normalizados com `normalizeCompletedAt`, fallback
   `${date}T12:00:00.000Z`).

3. `app/shared/utils/localStorageSync.ts` — `STORAGE_KEYS.DAY_EMOJIS =
   "Agenda_day_emojis"` e `DAY_EMOJI_HISTORY = "Agenda_day_emoji_history"`;
   incluir as duas chaves em `hasLocalDataToSync`.

4. `app/shared/utils/dateUtils.ts` — `formatHistoryTimestamp(value: string)`
   (aceita ISO ou `YYYY-MM-DD` ancorado ao meio-dia local; retorna `DD/MM HH:mm`).

5. `app/api/database.types.ts` — tabelas `day_emojis` (Row/Insert/Update com
   `id,user_id,date,emoji,note,created_at,updated_at`) e `day_emoji_history`
   (`id,user_id,date,emoji,note,selected_at`).

6. `app/api/persistence.ts` — `upsertMany(rows, options?: { onConflict?: string })`.

7. `app/api/realtime.ts` — `TableName` ganha `"day_emojis"` e
   `"day_emoji_history"` + `.on("postgres_changes", ...)` para as duas.

8. `app/api/sync.ts` — sincronizar os dois arrays locais
   (`upsertMany` com `onConflict: "user_id,date"` para o registro do dia) e
   remover as chaves locais quando der certo.

9. `app/features/providers/composition.ts` — `"day-emoji"` logo após
   `"ui-settings"`, com dependência `["ui-settings"]`.

10. `app/features/providers/FeatureProviders.tsx` — `<DayEmojiProvider>` dentro
    de `<UiSettingsProvider>` (envolvendo `<MobileProvider>`).

11. `app/features/index.ts` — `export { useDayEmoji, DayEmojiProvider } from "./dayEmoji";`

12. `app/components/index.ts` — `export * from "./EmojiPicker";`

13. `app/features/stats/index.ts` — exportar `useDayEmojiStats` e o tipo.

14. `app/components/UserMenu/UserMenu.tsx` (o mais delicado):
    - imports: `useParams`, `useDayEmoji`, `isSameCalendarDay`/`parseDateFromURL`,
      `EmojiPickerModal` de `~/components/EmojiPicker`;
    - estado `emojiPickerOpen`;
    - `emojiDate` = `params.date` válido (`/^\d{4}-\d{2}-\d{2}$/`) ou hoje;
    - item de menu **antes de Rotinas**, com `<span className="user-menu-emoji-emoji-icon">`,
      texto `Emoji do dia`/`Escolher emoji do dia` e hint `hoje`/data;
    - `handleEmoji` fecha o menu (`closeMenu()`) e abre o modal;
    - renderizar `{emojiPicker}` nas **três** variantes (nav, header, mobile).

15. `app/components/StatisticsView/StatisticsView.tsx` — importar
    `DayEmojiStatsSection` e renderizar `<DayEmojiStatsSection preset={preset} offset={offset} />`
    **fora** do bloco `stats.hasData` (o emoji independe de tarefas).

16. `app/routes/estatisticas.tsx` e `app/routes/lunacoes.tsx` — envolver com
    `FeatureRuntimeProvider` > `UiSettingsProvider` > `DayEmojiProvider` >
    `MobileProvider` (o `UserMenu` usa `useDayEmoji` e `useFeatureRuntime`).

17. `app/routes/agenda/AgendaNotesContent.tsx` — `<DayEmojiBadge date={selectedDate} />`
    abaixo do título do dia (wrapper `.notes-day-header` + `.notes-day-title-group`).

18. `app/layouts/mobile/MobileShell.tsx` — `<DayEmojiBadge date={selectedDate} />`
    entre a topbar e o `MetasCarousel`.

19. `app/features/settings/services/databaseTransfer.ts` — colunas
    `dayEmojiDate/dayEmojiEmoji/dayEmojiNote/dayEmojiUpdatedAt/dayEmojiSelectedAt`,
    export/import de `dayEmoji` e `dayEmojiHistory` e flag
    `hasDayEmojiColumns` (backup antigo não apaga emojis locais).

20. `app/features/settings/store/modules/dataMaintenance.ts` — gravar
    `Agenda_day_emojis`/`Agenda_day_emoji_history` **só** se `hasDayEmojiColumns`.

21. `app/features/settings/store/dataMaintenanceContext.tsx` — `useDayEmoji()` e
    passar `dayEmojis: Object.values(byDate)`, `dayEmojiHistory: history`.

22. CSS:
    - `app/styles/components.css`: bloco "Emoji do dia" (`.user-menu-emoji-*`,
      `.notes-day-header`, `.notes-day-title-group`, `.day-emoji-badge*`,
      `.emoji-picker*`, `.emoji-picker-modal*`);
    - `app/styles/mobile.css`: ajustes dentro da media query (modal full, 44px,
      fonte 16px no textarea, badge com safe-area);
    - `app/styles/statistics.css`: `.stats-emoji-*`.

23. `scripts/agenda-mcp.mjs` — `TABLES.day_emojis` e `TABLES.day_emoji_history`
    + linha do texto de ajuda.

24. `data/supabase_schema.sql` — DDL das duas tabelas no schema base.

25. `docs/MIGRATIONS_SUPABASE.md` — bloco 6 (já vem do commit `da59766`;
    conferir se não duplicou) e renumeração.

26. Testes: `tests/feature-providers-composition.test.js` (day-emoji após
    ui-settings), `tests/shared-utils.test.js` (hasLocalDataToSync com as chaves
    novas), `tests/user-menu-navigation.test.js` (item de emoji antes de
    Rotinas), `tests/settings-database-transfer.test.js` (novos campos +
    `hasDayEmojiColumns`).

## Verificação

```bash
npx react-router typegen   # sem isso o tsc falha em ./+types/*
npx tsc --noEmit
npm run css:check
npm test
npm run build
npm run validate           # gate completo
```

## Pegadinhas

- O modal usa `createPortal(document.body)`; não renderizar dentro de
  `overflow: hidden` do painel/drawer.
- `useDayEmoji` é obrigatório: qualquer rota que renderize `UserMenu` precisa do
  `DayEmojiProvider`, senão quebra em runtime.
- `day_emojis` precisa do índice único `(user_id, date)` — é ele que faz o
  `upsert` com `onConflict` funcionar; sem a migração nada persiste em produção.
- Não reordenar o menu: o teste exige emoji do dia **antes** de Rotinas e
  Estatísticas depois de Rotinas.
- `notes-day-header` substituiu `flex items-center justify-between` inline no
  cabeçalho do dia; o CSS tem a classe.
