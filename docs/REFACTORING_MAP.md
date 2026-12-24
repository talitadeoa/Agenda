# Mapa de Refatoração por Partes

Este documento divide o app em **partes (fatias)** para que cada rodada de
refatoração analise uma parte por vez, com escopo fechado e gate de validação
(`pnpm run validate`) no final.

> Para o que fazer **agora** (bugs, testes, ordem de ataque), ver
> [docs/NEXT_STEPS.md](./NEXT_STEPS.md). Este mapa é o inventário por fatia;
> o NEXT_STEPS é a fila priorizada.

Cada parte lista: escopo, o que **já foi limpo** nas rodadas anteriores e o
que **ainda dá pra melhorar** (com estimativa de linhas). Os achados vieram de
uma varredura completa do codebase (stores, API, componentes e testes).

## Fatias e ordem sugerida

| # | Parte | Estado | Próxima prioridade |
|---|-------|--------|--------------------|
| 1 | `shared/` | Em boa forma | Baixa |
| 2 | `api/` | Em boa forma | Média (sync.ts, welcomeOnboarding) |
| 3 | `core/` | OK | Baixa |
| 4 | `features/*` (stores) | Melhorou, ainda tem boilerplate | **Alta** |
| 5 | `routes/agenda` | OK | Média |
| 6 | `layouts/` | Duplicação visual | Média |
| 7 | `components/` | Duplicação visual | Média |

---

## 1. `app/shared/`

**Escopo:** utils, hooks genéricos, UI primitives, constantes e tipos. Regra
arquitetural: não pode importar de `api`, `core`, `features` nem `layouts`
(validado por `pnpm run check:arch`).

**Limpo nesta rodada:**
- `logger.ts` agora centraliza `logError` e `getErrorMessage` (antes espalhados
  em `api/notes.ts`, `api/welcomeOnboarding.ts` e `authErrors.ts`).
- `filterByText.ts` novo — removeu a lógica idêntica de filtro de
  `notes/context` e `backlog/context`.
- `dateUtils.ts` ganhou `startOfWeek` e `forEachDayInRange` (eram cópias locais
  em `computeStats.ts`).
- `themes.ts` ganhou `getThemeOption` e `themeSwatchGradient` (3 cópias
  divergentes em ThemeSelector/VerticalNav/MobileDrawer).
- `useRefMirroredSetter.ts` novo — substituiu o setter com ref espelhado
  repetido em notes/backlog/pages.
- `useResizable.ts` novo (core) + wrappers finos `useResizablePanel` e
  `useResizableHeight` — os dois hooks eram 95% iguais (~130 linhas a menos).
- `useAuthGatedInit.ts` novo — init por identidade de auth (user id ou
  "local"), usado por backlog/pages/routines.
- `useDebouncedCallback.ts` novo — debounce "last call wins" reutilizável.
- `realtimeEvents.ts` novo — `reduceRealtimeEvent` aplica INSERT/UPDATE/DELETE
  de realtime a uma coleção (usado por backlog/routines/pages via
  `applyRealtimePageEvent`).
- `sunTimes.ts` reescrito com `astronomy-engine` (antes: ~55 linhas de
  matemática NOAA feita à mão; a lib já era dependência).
- `validation.ts`: parâmetro `multiline` do `stripHtml` removido (nenhum
  chamador usava).

**Ainda dá pra melhorar:**
- `sanitizePageContent` (~90 linhas de máquina de tokens) — **manter**: o
  código roda em Node (testes) e no servidor; trocar por `DOMParser` exigiria
  jsdom e quebraria o ambiente isomórfico. Aceito como débito consciente.
- `validation.ts` vs `api/*`: mapeadores snake→camel continuam 1 por entidade
  (um `pickDb()` genérico economizaria ~25 linhas, mas a routines tem lógica
  própria — ganho real pequeno).

---

## 2. `app/api/`

**Escopo:** única fronteira com Supabase (`@api/client` só aqui). Persistência
(`persistence.ts`), entidades (notes/backlog/pages/routines/stats), auth,
realtime, sync e lunar.

**Limpo nesta rodada:**
- `persistence.ts`: `selectRange` genérico (antes 4 queries copiavam
  `select().eq().gte().lte()` à mão); `local.load/save` com chave opcional
  (morreu `loadByKey/saveByKey`).
- `notes.ts`: `runRemote` unificou 6 métodos `if (error) { log; return false }`;
  `fetchLunarNotesByRange` passou a selecionar `parent_id` (corrige perda
  silenciosa de indentação); loops de `localStorage` via `Object.keys`.
- `stats.ts`: adaptador morto removido — usa `notesPersistence.remote.selectRange`.
- `auth.ts`: helpers `notInitialized*` colapsados em um; `setSession` e
  `updateAuthUserData` removidos (sem uso no app nem nos testes).
- `routines.ts`: `updateRoutineOrders` era N+1 (um UPDATE por rotina) — agora é
  um único `upsertMany`.
- `sync.ts`: upserts crus substituídos pelos adapters exportados
  (`backlogPersistence` etc.) e o retry item-a-item de notes ficou paralelo.
- `lunar.ts`: `phasesInRange` (generator) unificou os dois loops quase
  idênticos de `SearchMoonPhase`.
- Tipo morto `RoutineFrequencyConfig` removido.
- `localStorageSync.ts` e `privacy.ts`: `Object.keys` no lugar de loop de índice.

**Ainda dá pra melhorar:**
- `welcomeOnboarding.ts` (~40 linhas): **decisão de manter raw** — o upsert
  usa `onConflict: "user_id,device_type" + ignoreDuplicates` e `.is(...)` no
  update, semântica que o adapter atual não cobre sem estender `upsertMany`
  com opções; estender o adapter para um único caller não compensa hoje.
- Row→domain mappers (notes/backlog/pages/stats) seguem o mesmo shape — um
  camelizador compartilhado economiza ~25 linhas (ganho pequeno, risco baixo).

---

## 3. `app/core/`

**Escopo:** infra transversal — `auth/AuthContext.tsx`, `realtime/useRealtimeChannel.ts`,
`app/core/config/env.ts`.

**Limpo nesta rodada:** nada estrutural (a parte já era enxuta).

**Ainda dá pra melhorar:**
- `AuthContext.tsx` tem `useLayoutEffect` de inicialização síncrona — verificar
  se dá pra simplificar com `useState` lazy + `useEffect` sem regressão de
  flash (não foi mexido por segurança).

---

## 4. `app/features/*` (stores por domínio)

**Escopo:** notes, backlog, pages, routines, settings, mobile, calendar,
celebration, interaction, stats, providers. Padrão: `store/{state,actions,
reducer,selectors,context}` + hook público.

**Limpo nesta rodada:**
- `settings/store/uiContext.tsx`: 9 setters idênticos viraram `useSettingsSetter`
  (factory por chave); `DEFAULT_UI_SETTINGS` agora deriva de
  `initialSettingsState` (antes duas fontes de verdade); dois efeitos de init
  fundidos em um.
- `routines/store/context.tsx`: mapper `mapRoutineFromPayload` extraído
  (INSERT/UPDATE duplicados); callbacks deixaram de depender de `routines`
  (corrige churn de re-render do `value` e o `nextOrder` lido de closure
  stale, via `routinesRef`).
- `notes/backlog/pages`: setter com ref espelhado substituído por
  `useRefMirroredSetter`; filtro por texto via `filterByText`.
- `backlog/pages/routines`: efeito de init auth-gated e switch de realtime
  substituídos por `useAuthGatedInit` + `reduceRealtimeEvent` (o useCallback
  em volta do callback de realtime virou closure simples — o
  `useRealtimeChannel` já segura ref).
- `notes`: `scheduleOrderUpdate` (debounce de 500ms feito à mão) virou
  `useDebouncedCallback` — segundo sistema de timer removido do arquivo.
- `notes`/`backlog`: fallback local agora via `useLocalFallbackSync`
  compartilhado — notes ganhou a limpeza da chave quando a lista esvazia e
  o `isLoadedRef` do backlog (espelho do reducer) morreu.
- `mobile/store`: `value` com useMemo de 30+ deps virou objeto literal
  (o memo nunca evitava re-render — todas as deps estão no objeto).
- `celebration/store`: `reducer/actions/state/selectors` removidos (nunca
  usados pelo provider) + testes correspondentes removidos.
- `mobile/store/context.tsx`: sequência de reset deduplicada
  (`resetMobileSheets` usada pelo efeito e pela API).

**Ainda dá pra melhorar (maior retorno do projeto):**
- `notes/context.tsx`: realtime ainda é bespoke (filtra por data + ordena por
  order no INSERT) — não coube no `reduceRealtimeEvent`; se valer a pena,
  adicionar opção de filtro/posição ao reducer ou deixar como está.
- `celebration/context.tsx`: assina notes e backlog inteiros e re-renderiza a
  cada tecla; os `prev*CompleteRef` são `usePrevious` feito à mão. **Decisão
  parcial:** os memos já impedem re-scan do efeito (deps são os booleanos);
  o custo real é o re-render do provider, que só se resolve separando o
  contexto. Aceito como débito até a feature ganhar mais estado.
- `pages/context.tsx:276`: `isTextOnlyUpdate` tem a condição invertida em
  relação ao notes — o branch `!isTextOnlyUpdate` quase nunca roda. Rever a
  semântica desejada.

---

## 5. `app/routes/agenda`

**Escopo:** orquestração — `useAgendaController` + `viewProps` + `workspaceProps`
+ panels/derived/renderers.

**Limpo nesta rodada:**
- `viewProps.ts` / `useAgendaController.ts`: props mortos
  (`mobilePageSheetOpen`, `onMobilePageSheetClose`) removidos da composição do
  PagesView; alias `headerProps` inlined.
- `PagesView`: props mortos removidos da interface.

**Ainda dá pra melhorar:**
- `useAgendaController.ts` (1083 linhas): o maior arquivo de orquestração.
  Candidatos a extração: montagem dos props por superfície, efeitos
  (`useAgendaEffects`) e `addBacklogItemAndFocus` (async artificial — o
  `AgendaBacklogList` espera Promise; dá pra tornar síncrono ajustando o tipo
  do consumidor).
- `MobileShell.tsx` duplica `handleAddBacklogItem` que o controller já expõe
  (repasse em vez de reimplementar).

---

## 6. `app/layouts/`

**Escopo:** `DesktopShell`, `MobileShell` (+ MobileDrawer, WeekSheet,
PagesSheet, mobileSurfaceProps).

**Limpo nesta rodada:**
- `MobileDrawer.tsx`: `toThemeGradient`/lookup local substituídos por
  `themeSwatchGradient`/`getThemeOption` (também removida divergência de
  edge-case com array vazio).

**Ainda dá pra melhorar:**
- `MobileShell.tsx:466-577`: `createMobileSurfaceHostProps` com 53 inputs e
  55 deps de `useMemo` (54 únicas) — o memo nunca evita re-render. Remover o
  memo ou quebrar por superfície (~30 linhas).
- `mobileSurfaceProps.ts`: `resolveActiveMobileSurface` com if-chain de 5
  booleanos (tabela de prioridade ficaria menor e igual).
- `WeekSheet.renderDay` reparseia datas em cada label — pré-computar nos
  `sections` memo.
- Labels de data pt-BR existem em 3 formatos divergentes (MobileShell,
  WeekSheet, LunarNotesAccordion) — consolidar em `dateUtils` cuidando para
  não mudar texto visível.

---

## 7. `app/components/`

**Escopo:** views (CalendarView, PagesView, StatisticsView, LunationsView,
LunarNotesAccordion) e widgets (RoutineRow, ThemeSelector, VerticalNav,
FABMenu, UserMenu, RoutinesModal, Header).

**Limpo nesta rodada:**
- `ThemeSelector.tsx`: props mortos (`primaryView`/`onPrimaryViewChange`)
  removidos; wrappers `handleThemeSelect`/`handleViewAll` inlined; gradient e
  lookup vindos de `shared/constants/themes`.
- `VerticalNav.tsx`: idem (props mortos + helpers compartilhados).
- `Header.tsx`: parou de passar props mortos ao ThemeSelector.
- `RoutineRow.tsx` + `EditableCell.tsx`: `onBackspaceEmpty` virou opcional
  (morreu o no-op `() => {}`).
- `useConfirmDialog` novo (shared/hooks) — aplicado em AgendaNotesContent,
  RoutinesModal e nos 2 dialogs do PagesView (antes: trio de estado
  `isOpen/confirm/cancel` repetido 5×).
- `CalendarView`: preview por célula passou a ser memoizado uma vez por
  render (antes `getDatePreviewItems` rodava para as 42 células a cada tecla
  digitada).

**Ainda dá pra melhorar:**
- **Ícones SVG duplicados** — **decisão parcial:** os chevrons variam em
  size/strokeWidth/strokeLinecap entre os 4 arquivos; não são byte-idênticos.
  Se for extrair, criar componente com props de tamanho e preservar cada
  combinação (ganho ~40 linhas, mas com risco visual).
- `CalendarView.tsx`: header de mês/semana duplicado no mesmo arquivo (~30
  linhas) — extração pura, ficou para a próxima rodada.
- Debounce de timeout copiado em CalendarView e RoutineRow (~45 linhas) —
  `useDebouncedCallback` já existe; falta adicionar `flush` ao hook para o
  commit no unmount do RoutineRow.
- `RoutineRow.tsx`: `pendingTitleRef`/`pendingSubtasksRef`/`localSubtasks`
  espelham props com 3 efeitos de sync — consolidar num commit debounced.
- `LunarNotesAccordion.getMainPhase`: if-ladder de 6 condições → tabela de
  palavras-chave.
- `PagesView.applyFormat`/`handleContentKeyDown`: if-chains → mapas
  `{ b: "bold", i: "italic", u: "underline" }`.

---

## Como rodar a próxima rodada (parte a parte)

1. Escolher UMA fatia da tabela acima.
2. Ler os arquivos da fatia (não confiar em relatório de exploração: verificar
   uso também em `tests/` antes de declarar código morto).
3. Aplicar as mudanças mantendo contrato público dos hooks e sem mudar texto
   visível/UX.
4. Gate local: `pnpm run validate` (arquitetura + docs + typecheck + css +
   build + `pnpm test`).
5. Atualizar esta tabela: mover item de "Ainda dá pra melhorar" para
   "Limpo" com o que mudou.

## Heurísticas de análise por parte

- **Duplicação > 2 cópias idênticas** → extrair para `shared/` (se for
  genérico) ou para o módulo da própria feature.
- **Código morto**: checar `app/` E `tests/` antes de remover; remover teste
  que pina módulo morto junto.
- **Abstração para 1 uso só** → não extrair (ex.: `useClickOutside` com um
  único consumidor limpo foi descartado de propósito).
- **Código isomórfico (roda em Node/testes/SSR)** → não trocar por APIs de
  browser (ex.: sanitizer com DOMParser foi descartado por isso).
- **N+1 e loops O(n²)** → corrigir com batch (`upsertMany`, `Promise.all`).
