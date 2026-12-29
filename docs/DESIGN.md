# Design System da Agenda

Documento normativo de UI: tokens, temas, superficies, componentes, layout e
guardrails. Se o codigo e este documento divergirem, o codigo esta certo *para o
comportamento atual* e este documento esta desatualizado — abra um PR corrigindo
o que for intencional e um bug/plano para o que for acidente.

Documentos relacionados:

- [ARCHITECTURE.md](./ARCHITECTURE.md) — fronteiras de camadas
- [ADR-004](./adrs/ADR-004-ui-foundation-strategy.md) — estrategia de UI base
- [plans/2026-11-27-time-blocking-design.md](./plans/2026-11-27-time-blocking-design.md)
  — desenho da visualização Time Blocking
- [plans/2026-02-26-css-tailwind-refactor-plan.md](./plans/2026-02-26-css-tailwind-refactor-plan.md)
  — plano de refatoracao CSS
- [CSS_AUDIT_BASELINE.json](./CSS_AUDIT_BASELINE.json) — snapshot do auditor de CSS

## 1. Principios

1. **Vidro, nao decoracao.** A superficie principal e "glass" (vidro fosco com
   brilho e relevo). Textura existe para dar profundidade, nunca para competir
   com o conteudo.
2. **Um token, nenhuma cor solta.** Componentes usam `var(--color-theme-*)` ou
   utilitarios derivados. Hex hardcoded em componente e regressao de tema.
3. **Claro e escuro sao pares.** Todo tema claro tem um escuro equivalente; a
   troca automatica acompanha nascer/pôr do sol.
4. **Mobile nao e uma versao menor.** Mobile tem shell, gestos, sheets e alvos de
   toque proprios (44px), com estado explicito em atributo — nunca por classe
   `.open`.
5. **Movimento discreto.** Transicoes de 150-320ms; toda animacao relevante
   respeita `prefers-reduced-motion`.
6. **Acessivel por padrao.** Anel de foco visivel, contraste nos dois tons, texto
   em pt-BR e areas de toque confortaveis.

## 2. Onde o design mora

| Arquivo | Papel |
|---|---|
| `app/styles/themes.css` | `@theme` (tokens), tokens de vidro, os 8 temas em `[data-theme]` e os ajustes de vidro por tom |
| `app/styles/glass.css` | Camada de vidro: ~97 regras, todas escopadas em `[data-surface="glass"]` (fora isso, so um `:root` com as texturas `--glass-button-texture` / `--glass-nav-texture`) |
| `app/styles/components.css` | Classes de componente legadas (`btn`, `input`, `modal`, `icon-btn`, `tab`, `note-block`, ...) — o maior arquivo, dividir ao mexer |
| `app/styles/mobile.css` | Uma unica media query de 1024px com todo o layer mobile |
| `app/styles/statistics.css`, `lunations.css`, `time-blocking.css`, `projects.css`, `painel.css`, `painel-v2.css`, `christmas.css` | CSS por feature, carregado ao final |
| `app/styles/ui-lab.css` | Bancada `/laboratorio` (referência de efeitos); escopado em `.ui-lab` |
| `app/styles/halo.css` | Halo Button/Input nos temas escuros e Border Beam do card do painel (todos os temas); fica fora do `@layer` e fora do `/laboratorio` |
| `app/shared/ui/` | Primitives reutilizaveis (`UIButton`, `UIInput`, `UITextarea`, `UIDialog`, `ConfirmDialog`, `SwipeToDeleteRow`, `EditableCell`) |
| `app/shared/ui/tokens.ts` | Nomes de classe que as primitives aplicam (`btn`, `btn-primary`, `input`, `modal`) |
| `config/styles/tailwind.config.ts` | Config JS historica: **nao entra no build** (ver §9) |
| `scripts/css-audit.mjs` | Auditor: tamanho dos arquivos, `!important`, leaks de escopo de vidro e de `.open` |

Ordem de import em `app/app.css` (a ordem e a cascata — nao reordene):

```css
@import "tailwindcss";
@import "./styles/themes.css";   /* tokens + temas */
@import "./styles/glass.css";    /* superficie de vidro */
@import "./styles/components.css";
@import "./styles/statistics.css";
@import "./styles/lunations.css";
@import "./styles/time-blocking.css";
@import "./styles/projects.css";
@import "./styles/painel.css";
@import "./styles/painel-v2.css";
@import "./styles/christmas.css";
@import "./styles/ui-lab.css";
@import "./styles/halo.css";
@import "./styles/mobile.css" screen and (max-width: 1024px);
```

## 3. Tokens

### 3.1 Cor (semantica)

Definidos em `@theme` com o prefixo `--color-theme-`, o que gera utilitarios
(`bg-theme-bg-primary`, `text-theme-accent-primary`, ...). Valores por tema ficam
em `[data-theme="..."]`.

| Token | Uso |
|---|---|
| `bg-primary` / `bg-secondary` / `bg-tertiary` | fundo da app, paineis, campos |
| `surface-muted` | hover sutil, chips, realce baixo |
| `text-primary` / `text-secondary` / `text-muted` | texto principal, apoio, micro-rotulos |
| `accent-primary` | acao principal e destaque |
| `accent-strong` | hover/estado ativo do primario |
| `accent-secondary` | apoio (calendario, badges) |
| `accent-tertiary` / `accent-quaternary` | gradientes e fins decorativos |
| `border` | divisores e contornos |
| `hover` | camada de hover em superficies transparentes |
| `glass` | fundo translucido de cards/modais |

Regras:

- **Nunca** use cor absoluta em componente novo. Excecoes aceitas: `bg-red-600`
  para acao destrutiva (`UI_BUTTON_VARIANT_CLASS.danger`) e gradientes com
  `rgba(255,255,255,...)` de brilho de vidro.
- Os tokens por tema com prefixo fora de `theme` (`--color-dark-*`,
  `--color-light-*`, `--color-golden-hour-*`, `--color-crystal-*`, ...) estao em
  `@theme` mas **nao devem ser usados em codigo novo**: duplicam o que o tema ja
  define em `--color-theme-*`. Sao divida tecnica (§10).
- `--theme-crystal-glow-1|2|3` pintam o fundo radial do vidro e sao definidos por
  tema — mexa neles ao criar tema, nao no `glass.css`.

### 3.2 Tipografia

| Token | Fonte |
|---|---|
| `--font-body` / `--font-display` | Inter Variable → Inter → system-ui |
| `--font-mono` | Fira Code Variable → SFMono → Menlo/Consolas |

- Corpo usa `Inter`; `display` hoje e identica (mantida por compatibilidade).
- `font-mono` aparece em micro-rotulos de calendario (`text-[8px]`) e dados
  tecnicos. Nao use para texto corrido.
- Escala: prefira `text-xs|sm|base|lg` e `text-[10px]/[11px]` para rotulos em
  caixa alta com `uppercase tracking-wider` (padrao `.section-title`, `.tab`).
- `< 16px` em `input`/`textarea` no mobile causaria zoom automatico no iOS — por
  isso `mobile.css` forca 16px nesses controles.

### 3.3 Espaco, raio e elevacao

- Espaco: escala do Tailwind (`0.25rem` por passo). Sidebar esquerda no desktop:
  `md:w-82` (328px, `20.5rem`) — com `.lunar-mode` vai para `22rem` (352px).
  Sidebar direita: `md:w-80` (320px). Barra vertical: `72px` de largura. Os tokens
  `--spacing-sidebar-left|right` (280px) existem em `themes.css` mas nao estao em
  uso (§10).
- Raio:

| Token / classe | Valor | Uso |
|---|---|---|
| `rounded-lg` | 0.5rem | controles base (`btn`, `input`, chips) |
| `rounded-xl` | 0.75rem | modal desktop |
| `--radius-glass-pill` | 999px | botoes e tabs de vidro |
| `--radius-glass-card` | 24px / 26px | cards de vidro (o valor de `[data-surface="glass"]` vence `:root`) |
| `--modal-content-radius` | 16px | modal no mobile |
| `.vertical-nav` | 22px | barra vertical desktop |

- Elevacao: use `--glass-shadow-{sm,md,lg,xl}`, `--glass-shadow-{rest,hover,press}`
  e `--shadow-soft`. Sombra "na mao" so em elementos muito especificos (tooltips,
  fab) — se aparecer em dois lugares, vire token.

### 3.4 Movimento

Tokens existentes em `themes.css`:

```css
--duration-fast: 150ms;  --duration-normal: 200ms;  --duration-slow: 320ms;
--ease-out: cubic-bezier(0.16, 1, 0.3, 1);
--ease-in-out: cubic-bezier(0.45, 0, 0.55, 1);
--ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1);
```

Hoje o codigo usa principalmente `duration-150/200/300` do Tailwind (23x
`duration-200`) e algumas transicoes em ms (`240ms`/`160ms` no
`.auto-hide-bar-content`). Os tokens de duracao/easing **ainda nao sao
consumidos** — ao tocar em animacao, prefira `var(--duration-*)`/`var(--ease-*)`
para reduzir a divergencia.

Limites: interacao (hover/press) 150-200ms; entrada de painel 200-320ms; nada
acima de 320ms, exceto loops decorativos (pulso lunar).

### 3.5 Areas seguras

`--mobile-safe-{top,bottom,left,right}` vem de `env(safe-area-inset-*)`. Todo
elemento fixo no topo/rodape do mobile soma esses valores (ver `.mobile-topbar`,
`.mobile-settings-screen-header`, `--modal-content-max-*`).

## 4. Superficies

O `<html>` recebe `data-surface="glass"` em `app/root.tsx`, entao **a app inteira
e vidro**; nao existe modo "flat" selecionavel (o estado `surfaceStyle` foi
removido — ver `tests/crystal-surface-only.test.js`).

Contrato:

1. Toda regra de vidro em `glass.css` comeca por `[data-surface="glass"]`.
2. Overrides por tema escuro tambem: `[data-surface="glass"]:is([data-theme="dark"], ...)`.
   `npm run css:audit` **reporta** (`Surface scope leaks`) e
   `tests/css-contracts.test.js` / `tests/css-audit-contract.test.js` **quebram**
   se um override de calendario escuro escapar do escopo.
3. Estrutura de um card de vidro: `border` de 1.5px `--glass-border-soft`,
   `background-color` `--glass-surface-bg-strong`, `background-image` em duas
   camadas (degrade vertical + radial de brilho), `box-shadow` com
   `--glass-shadow-rest` + inset top/bottom, `backdrop-filter: var(--glass-backdrop)`.
4. Vidro em tema claro pede borda branca forte; em tema escuro
   (`dark`, `catppuccin`, `obsidian-forge`, `midnight`, `dracula-night`) as
   variaveis sao sobrescritas para cinza-azulado — nao hardcode `rgba(255,255,255,...)`
   fora dos blocos de token.
5. No mês no desktop, os cards da lateral do calendário
   (`.calendar-sidebar-card`) são transparentes: calendário e cards ficam sobre
   o mesmo gradiente contínuo do layout, sem painel de vidro fechado na coluna
   da direita.

## 5. Temas

| Tom | `ThemeName` | Rotulo |
|---|---|---|
| claro | `golden-hour` | Golden Hour |
| claro | `paper` | Folha Limpa |
| claro | `crystal` | Cristal (default claro) |
| claro | `dracula-light` | Dracula Claro |
| escuro | `catppuccin` | Catppuccin (default escuro) |
| escuro | `obsidian-forge` | Forja Obsidiana |
| escuro | `midnight` | Meia-noite |
| escuro | `dracula-night` | Dracula |

- A fonte da verdade dos nomes/rotulos/swatches e
  `app/shared/constants/themes.ts`; o tipo esta em `app/shared/types/index.ts`.
- `data-theme` e escrito em `document.documentElement` (pre-hydration em
  `root.tsx`, depois por `uiContext.tsx`).
- Persistencia: `Agenda_theme_prefs` (modelo atual, dois slots claro/escuro),
  legado `Agenda_ui_settings` + `Agenda_theme` (migrado por `parseThemePrefs`).
- Troca automatica: `resolveThemeSelection` escolhe o slot claro/escuro conforme
  `isDaylight` (nascer/pôr do sol calculados offline em `shared/utils/sunTimes.ts`,
  observador padrao em Natal (RN)).

### Checklist: adicionar um tema

1. Adicionar o id em `ThemeName` (`app/shared/types/index.ts`).
2. Adicionar a opcao (label, description, tone, swatch) em `THEME_OPTIONS`
   (`app/shared/constants/themes.ts`).
3. Criar o bloco `[data-theme="<id>"]` com todos os `--color-theme-*` e os tres
   `--theme-crystal-glow-*`.
4. Se for escuro, incluir o id nas listas de temas escuros de `glass.css` e de
   `themes.css` (`[data-surface="glass"][data-theme="..."]`).
5. Sincronizar o script inline de `app/root.tsx` (`lightThemes` / `darkThemes`) —
   ele roda antes da hidratacao e evita flash do tema errado.
6. Conferir contraste de texto de apoio e de `accent-primary` sobre
   `bg-primary`, e anel de foco visivel.
7. Rodar `npm test` (cobre `tests/theme-selection.test.js`,
   `tests/theme-time.test.js`, `tests/tailwind-token-contract.test.js`).

## 6. Componentes

### 6.1 Primitives (`app/shared/ui`)

Use primitives para coisa nova; elas aplicam classes legadas por baixo, entao o
visual continua unico.

| Componente | Classes aplicadas |
|---|---|
| `UIButton` | `btn` + variante (`btn-primary`, `btn-secondary`, `danger`, `ghost`) + tamanho |
| `UIInput` / `UITextarea` | `input` |
| `UIDialog` | `modal`, `modal-content`, `modal-header`, `modal-title`, `modal-close` |
| `ConfirmDialog` | `UIDialog` + acao destrutiva |
| `SwipeToDeleteRow` | gesto de swipe mobile |
| `EditableCell` | celula de texto editavel |

Variantes de botao: `primary` (acento), `secondary` (superficie muted),
`ghost` (contorno), `danger` (vermelho). Tamanhos: `sm`, `md`, `lg`.

### 6.2 Time Blocking (agenda semanal)

A semana tem duas visualizações: a lista atual (padrão) e o Time Blocking.
Nenhuma substitui a outra — o seletor `Lista | Time blocking` no cabeçalho da
semana alterna, e a escolha fica em `localStorage` (`Agenda_week_layout`).

- Componente: `app/components/TimeBlockingView/` (independente, recebe os mesmos
  dados de `useWeekNotes`).
- Regras puras: `app/shared/utils/timeBlocking.ts` (parse/snap de 15 min,
  duração, faixas de sobreposição, janela do eixo, categorias).
- Estilo: `app/styles/time-blocking.css`. Altura da hora em
  `--tb-hour-height: 64px` precisa espelhar `HOUR_HEIGHT` no componente.
- Cores: primeira `#tag` da tarefa escolhe uma das 6 cores derivadas dos tokens
  `--color-theme-accent-*` — sem hex novo.
- Drag/drop: mover (vertical = horário, horizontal = dia) e redimensionar pela
  borda inferior, sempre em passos de 15 min, com prévia e horário de destino.
- Espaço vazio: clique abre a criação no horário do ponteiro; arrastar marca o
  intervalo. O diálogo escolhe **Tarefa do dia** ou **Rotina** (semanal, com os
  dias da semana do slot e o horário escolhido).
- Densidade do cartão pela duração (`resolveTimeBlockDensity`): **compacto**
  (até 45 min) texto em 1 linha; **médio** (até 90 min) texto em 2 linhas;
  **completo** (acima) acrescenta os metadados (rotina, `#tag`, fim no dia
  seguinte). O horário **não** é texto do cartão: a posição/altura na grade e o
  tooltip o informam.
- Criar rotina pelo slot usa o **mesmo editor do menu de rotinas** embutido no
  diálogo (recorrência, dias, intervalo, mês/lua, subtarefas), sem a seção de
  horário — que vem do slot.
- Abrir um cartão edita o que ele representa: **rotina** abre o menu de rotinas
  completo (recorrência, horário por dia e subtarefas do template) e **tarefa
  com subtarefas** mostra as subtarefas do dia (concluir, editar, remover,
  adicionar), o check da tarefa principal e o projeto opcional. O horário é
  escolhido num menu próprio (`TimeBlockingTimePicker`) com os tokens do tema,
  em vez do picker nativo do navegador. O diálogo é o mesmo no desktop e no
  mobile: cabeçalho fixo, uma única área de rolagem e ações no fim; no mobile as
  ações empilham com alvos de 44 px.
- Persistência: `notes.start_time` / `notes.end_time` (`time`, nullable) e
  `notes.date` ao trocar de coluna. Tarefas sem horário continuam na régua
  "Sem horário" do rodapé.
- No desktop, as tarefas do calendário (semana em lista e mês) só mostram o
  chip de horário (`note-action-btn--schedule`) com a linha em edição — o mesmo
  critério de "mover para pendências" na semana. Fora da edição o horário fica
  implícito; na grade do Time blocking ele vem da posição/altura do bloco.
- Rotinas: o menu de rotinas tem um campo **Horário (opcional)**. Com horário, a
  ocorrência já nasce agendada; sem horário, cai na régua "Sem horário" e pode
  ser agendada pela grade. Horário definido no menu **ou** na grade fica salvo na
  rotina (`routines.frequency_config.startTime/endTime`), então tem permanência
  nas próximas ocorrências. Dias futuros mostram blocos de prévia tracejados
  (`routine-preview:<routineId>`), que abrem o horário da rotina.
- Detalhe da feature: componente `app/components/TimeBlockingView/`.

### 6.3 Projetos

Aba `projects` (rotas `/projetos` e `/projetos/:projectId`, dentro do
`agenda-shell`). Um projeto é uma coleção de tarefas com um objetivo: as
tarefas continuam sendo itens do `backlog` (`backlog.projectId`), então o
projeto organiza e o backlog carrega o estado — não existe segunda lista de
tarefas e o progresso é **derivado**, nunca persistido.

Direção visual (inspirada no vocabulário do Things, não na marca): o conteúdo
é uma folha contínua — linhas sem card, sem sombra, divisória só sob títulos de
seção; a hierarquia vem da tipografia (título 30px/600, tarefa 16px/400,
apoio 13px `text-secondary`, seção 15px/600 em `accent-strong`). Cor é estado,
não ambientação: o anel de progresso usa `accent-primary` sobre trilha `border`.

- Componente: `app/components/ProjectsView/` (lista por área + detalhe) e
  `app/components/ProjectProgressRing/` (anel 16/24px, `ratio: null` em
  projeto sem tarefas — nunca anel cheio de graça).
- Regras puras: `app/features/projects/domain/projectProgress.ts`
  (`computeProjectProgress`, `groupProjectsByArea`, `groupTasksBySection`,
  `filterProjects`, `splitProjectTasks`).
- Hook público: `useProjects()` (store) e `useProjectSummaries()` /
  `useProjectTasks()` (derivados do backlog). `useProjectSummaries` é o
  contrato para painéis: devolve `{ project, completed, total, ratio }` por
  projeto, com `ratio: null` quando não há tarefas.
- Estilo: `app/styles/projects.css` (importado antes do layer mobile).
  Mobile: lista → detalhe com topbar própria (`MobileProjectsTopbar`), sem FAB
  e com alvos ≥44px. A ação **+** da topbar é o único botão de novo projeto na
  lista (no detalhe some, já que a folha do projeto tem as próprias ações).
- Cores de área (`ProjectColorIndex` 0..5): reaproveitam as seis cores
  derivadas dos tokens de acento do Time blocking, via `--project-color` e
  `[data-project-color]`. Sem hex por tema.
- Vínculo com o dia: "Agendar para hoje" numa tarefa do projeto cria a nota do
  dia **sem** remover o item do backlog (diferente de `moveBacklogToNotes`). A
  nota guarda `notes.projectId` e `notes.sourceId` (id da tarefa) — a mesma
  tarefa não é agendada duas vezes no mesmo dia. Migração:
  `data/notes_project_link_migration.sql` (item 12 em `MIGRATIONS_SUPABASE.md`).
- Arquivar: ação no detalhe (`Arquivar`/`Restaurar`); a lista lateral alterna
  entre ativos e `Arquivados (N)`. Arquivado sai das listas ativas, do painel e
  do seletor de rotinas, mas continua abrível e restaurável.
- Reordenar: arrastar com `useDragReorder` (mesmo gesto de Rotinas/Notas)
  reordena projetos (`reorderProjects`) e tarefas dentro do projeto
  (`backlog.order`, renumerado 0..n-1). O arraste é desabilitado na lista de
  arquivados.
- Seções: título da seção renomeia (clique), `×` desvincula as tarefas (elas
  voltam para o topo); `+ Nova seção` cria e abre uma tarefa já na seção; cada
  tarefa tem um seletor de seção.

### 6.4 Classes legadas

`components.css` define os blocos de UI por area: layout e shell
(`.layout`, `.sidebar-left`, `.header`, `.vertical-nav`), navegacao (`.tab`,
`.agenda-view-switcher-btn`, `.icon-btn`), conteudo (`.note-block`,
`.subtask-group`, `.note-action-btn`, `.backlog-item`), overlays (`.modal*`,
`.user-menu-panel`), formularios (`.input`, `.btn*`, `.checkbox-input`) e
calendario (`.calendar-grid`, `.day-cell`, `.day-moon`, `.moon-tooltip`).

Ao editar uma classe legada: verifique os dois shells (desktop e mobile) e os dois
tons (claro/escuro) — quase todo bug visual nasce de uma dessas quatro
combinacoes faltando.

### 6.5 Estados obrigatorios

Todo controle interativo entrega:

- `hover` — `hover:bg-theme-surface-muted` / `--glass-hover-*`;
- `focus-visible` — anel duplo (`0 0 0 2px bg-secondary` + `0 0 0 4px accent`) e,
  no vidro, halo de 7px com `--glass-focus-ring`. **Nunca** `outline: none` sem
  substituto;
- `active`/press — escala leve (`scale(0.92)`/sombra `--glass-shadow-press`);
- `disabled` — `opacity` reduzida + `cursor-not-allowed` + `:hover:not(:disabled)`
  nas regras de hover;
- estado selecionado usa `.active` (ou `aria-current`/`aria-selected`) e, no
  vidro, preenchimento `--glass-active-fill`.

### 6.6 Alvos de toque

- Mobile: minimo **44x44px** para qualquer alvo real (`.mobile-date-pill`,
  `.mobile-calendar-today`, tabs, botoes de sheet). Icones da topbar tem 48x48px.
  Excecoes legitimas: alvos decorativos (`pointer-events: none`) e o ajuste de
  telas <= 360px, onde `.mobile-date-pill` cai para 40px de altura.
- Desktop: `.icon-btn` tem 36x36px e cresce com padding `md:`.
- Checkboxes visuais tem 20x20px, mas a linha/subtarefa inteira e tocavel.

### 6.7 Checkbox

Tres estilos selecionaveis pelo usuario (`CheckboxStyle`):
`minimal` (quadrado arredondado 40%, contorno), `rounded` (mesmo formato de
quadrado arredondado 40%, preenchido com gradiente) e `bold` (mesmo formato de
quadrado arredondado 40%, com borda grossa e halo), este ultimo o padrao.
Aplicados como `checkbox-${style}` junto de `checkbox-input`; o raio vem de
`--checkbox-radius`.

### 6.8 Linha em edicao (destaque sutil)

Tarefa/nota e pendencia ganham destaque quando entram em edicao, **sem
alterar margem ou padding** — a linha nao cresce nem desloca o conteudo. O
gatilho e sempre `:focus-within` — no `EditableCell`, o modo texto
(`tagged-text-view`) recebe foco e o `contenteditable` tambem, entao as duas
superficies (mobile e desktop) animam sem estado extra no React.

Como funciona (`.note-block` em `components.css`):

1. Em `:focus-within`, a linha recebe superficie
   (`--color-theme-surface-muted`), raio (`--row-focus-radius`, 10px), sombra e
   borda interna de acento. O `contain: layout style` continua valendo: nada
   vaza entre linhas.
2. `.backlog-item` segue a mesma ideia, trocando a cor da borda e a sombra no
   foco.
3. Rotinas (`.routine-row`, `.routine-subtask`) reutilizam o destaque dentro do
   proprio espaco — a regra de `.routine-row:focus-within` esta em
   `components.css`, junto das demais linhas.
4. Animacao so de `box-shadow`, `border-color`, `background-color` e raio
   (150–320ms, `--ease-out`); altura, margem e padding nao animam.
   `prefers-reduced-motion: reduce` zera as transicoes — o estado final continua.
5. No mobile, o card do `.swipe-to-delete-row` continua recortando a linha em
   edicao normalmente, sem `overflow: visible`.

### 6.9 Painel (central diária e home mobile)

Rota `/painel` (fora do `agenda-shell`): central de organização diária em duas
colunas no desktop e empilhada em telas menores (breakpoint 1024px). É a home
em qualquer largura — no mobile, `/` redireciona para o painel
(`resolveHomePath`). Renderiza a variante glass v2 (seção 6.10); a variante
clássica v1 continua acessível em `/painel-v1` e a rota antiga `/painel-v2`
redireciona para `/painel`.

- **Divisor**: a coluna de contexto nasce em 340px para quem está logado; para
  quem não está logado a coluna de contexto fica com 40% e rotinas/tarefas com
  60%, descontando o vão entre elas (`resolvePanelContextDefaultWidth`), sem
  sobrescrever uma largura já salva.
- **Coluna esquerda**: Rotinas compactas no topo (subtarefas expansíveis);
  Tarefas do dia como área principal (checkbox, edição inline por
  `EditableCell`, subtarefas, concluir, **+ Tarefa** abaixo da última tarefa,
  título/faixa superior do cartão abrindo o dia e seta para Pendências); cartão
  de **Pendências** logo abaixo.
- **Pendências**: cartão próprio com cabeçalho recolhível (contagem de abertas
  na pílula de toggle). Ao expandir, o corpo cresce no fluxo com
  `grid-template-rows` animado (estado em `data-open`); mostra o backlog solto
  (tarefas de projeto ficam no painel de Projetos), reutiliza
  `BacklogItemComponent` e repete o padrão de **+ Tarefa** abaixo da última
  pendência. Sem a linha "X abertas de Y". No fechado o corpo fica `inert` e
  `aria-hidden`.
- **Coluna direita**: Saudação dinâmica por horário (sem a data, que já vive em
  outros cartões) com cartão alto, citação diária logo abaixo da saudação
  (sobre o céu) e arte que acompanha o
  período do dia (`dawn`, `morning`, `afternoon`, `dusk`,
  `night` — nuvens, estrelas, estrelas cadentes ocasionais no entardecer e à
  noite, constelações reais na janela leste (N → L → S, observador de
  Natal/RN, sem rótulos e só quando o período é `night`; catálogo em
  `app/api/constellationCatalog.ts`, posições em `computePanelConstellationSky`
  e projeção pura em `projectPanelConstellationSky`), pássaros, mar com ondas
  que rolam em parallax,
  espuma e areia da praia, com a arrebentação avançando e recuando na areia,
  variam por `resolvePanelTimePeriod`). O sol percorre um arco que cruza todo o horizonte
  entre 6h e 18h e a lua segue a rota real de nascer/pôr do dia selecionado
  (`computeMoonSkyRoute` + `resolvePanelSkyState`, com a fase de
  `resolvePanelMoonPath` e reflexo na água acompanhando o astro); o viewBox
  acompanha a largura real do cartão para não cortar os astros. O farol tem
  feixe oscilante, pulsação, halo e reflexos na água cujo ritmo, amplitude e
  brilho vêm de `profiles.farol_prefs` (`resolveFarolVisual` converte em
  variáveis CSS `--panel-beacon-*`; a Musa ajusta via `agenda_set_farol` no
  MCP e o `UiSettingsProvider` relê o perfil no login e periodicamente). O clima
  em tempo real (`app/api/weather.ts` via Open-Meteo, observador padrão de São
  Paulo, sem geolocalização; `usePanelWeather` atualiza a cada 10 min e ao
  voltar à aba) liga `data-weather` (`partly-cloudy`, `cloudy`, `rain`,
  `storm`; `clear` é o sol de sempre) na arte: sol entre nuvens claras no
  parcialmente nublado, céu
  encoberto com véu e nuvens densas, chuva em cortina e relâmpagos ocasionais
  na tempestade, escondendo pássaros e escurecendo astros sob o véu. O céu tem paleta própria
  fixa por período (não segue o tema claro/escuro do app) e o texto da saudação
  troca de contraste junto, com animação ambiente suave desligada em
  `prefers-reduced-motion`),
  Calendário semanal de 7 dias (semana
  anterior/próxima, Hoje; dia atual com borda/ponto de acento e dia selecionado
  preenchido com acento; título e faixa superior abrem a agenda, no mobile a
  semana em lista), Projetos sem ícone nem contagem no cabeçalho (título e
  faixa superior abrem `/projetos`; cada projeto abre o detalhe com `returnTo`
  para o painel) com barra de progresso e seta para expandir/recolher as
  tarefas do projeto (check e subtarefas expansíveis quando aberto; o resumo de
  tarefas ativas fica sem pontinho colorido) e Humor
  editável inline (emoji/nota de hoje + top em 30 dias).
- **Rodapé**: **Páginas fixadas** como links em pílulas discretas; o título e a
  faixa superior do cartão abrem a lista de páginas (no desktop, `/paginas`).
- **Mobile (home)**: topbar própria no padrão da topbar do dia
  (`PanelMobileTopbar`): avatar à esquerda abre o `MobileDrawer`, pílula central
  com o dia selecionado (atalho para abrir o dia na agenda; inclui fase da lua
  quando ligada) e ação de páginas à direita. O botão de páginas e o título do
  rodapé abrem a `PagesSheet` em lista, que é a única lista de
  páginas no mobile — a rota `/paginas` também abre essa folha. Ao abrir uma
  página a partir do painel, o `returnTo` no state leva o voltar de volta ao
  painel, não ao dia. Não existe mais header com voltar/Estatísticas.
  O conteúdo vira uma coluna única na ordem saudação → rotinas → tarefas e
  pendências → calendário semanal → projetos → humor → páginas, com o
  calendário compacto (setas + intervalo numa linha, dias em faixa própria e
  os 7 dias visíveis mesmo em 360px) e as linhas de tarefa com ações em alvo
  de 44px. Criar tarefa no dia gera o rascunho e foca o editor de forma
  síncrona (antes de persistir), para o teclado abrir no toque; o calendário
  semanal abre a folha da semana em lista (`state.openWeekLayout`) e o cartão
  de projetos leva à tela de projetos com `returnTo` para o painel.
- **Dados**: a data selecionada é estado local; hoje usa `useNotes` (notas
  vivas) e os demais dias usam `useWeekNotes`; trocar de dia sincroniza
  tarefas, rotinas e projetos sem reload. Regras puras em
  `app/routes/painel/panelViewModel.ts`, testadas em
  `tests/panel-view-model.test.js`.
- **Estilo**: `app/styles/painel.css` (base, compartilhada pelas duas variantes)
  e `app/styles/painel-v2.css` (camada glass da principal); apenas tokens
  `--color-theme-*` e `color-mix` para estados suaves. Movimento 150–280ms;
  `prefers-reduced-motion` desliga transições; no mobile alvos ≥44px. Detalhes
  de produto em [plans/2026-12-16-painel-design.md](./plans/2026-12-16-painel-design.md).

### 6.10 Painel v2 (variante glass — painel principal)

Rota `/painel` (`app/routes/painel.tsx`), acessível pela barra vertical no
desktop e pelo menu lateral no mobile (`VerticalNav` / `MobileDrawer`) com o
ícone de grade do v1. A variante clássica fica em `/painel-v1`
(`app/routes/painel-v1.tsx`) e segue acessível pela URL direta (sem botão na
barra vertical do desktop); `/painel-v2` redireciona para `/painel`. As duas
variantes reutilizam os mesmos dados, ações
e componentes (`PainelView` com `variant="v2"` ou `"v1"`); a diferença é só a
camada visual, escopada em `.panel-v2`.

- **Um cartão, uma receita**: `app/styles/painel-v2.css` define
  `--panel-v2-surface` (degraus de vidro + brilho radial), borda
  `--glass-border-soft`, raio `--radius-glass-card`, relevo só com realce
  interno (sem sombra externa que vaze para os vãos entre cartões) e
  `--glass-backdrop`. Todas as seções (rotinas, tarefas,
  pendências, calendário, projetos, humor, páginas) usam a mesma receita.
- **Tipografia padronizada**: uma única família (`--font-body`, com
  `--font-display` na saudação), títulos de cartão em micro-caixa alta
  (`0.72rem`, `letter-spacing: 0.12em`), corpo `0.93rem/1.5` no desktop e
  `1rem` no mobile; horários usam `--font-mono` com números tabulares.
- **Controles**: botões e links em pílula de vidro, dias da semana em azulejo de
  vidro e selecionado com o gradiente de acento; foco usa `--glass-focus-ring`.
- **Escopo**: regras só sob `.panel-v2` (sem alterar `/painel-v1`), só tokens
  `--color-theme-*` / `--glass-*` / `color-mix`; em `<= 1024px` o padding e os
  alvos de toque seguem o layer mobile do painel (≥44px) e transições desligam em
  `prefers-reduced-motion`.
- **Modo noite (temas escuros)**: em `dark`, `catppuccin`, `obsidian-forge`,
  `midnight` e `dracula-night` o painel v2 adota a linguagem do v1: fundo
  contínuo com a barra vertical (sem gradiente extra só no conteúdo), cartões
  opacos com `--color-theme-bg-secondary`, bordas de 1px suaves no tom da barra
  vertical e controles/calendário chapados sem vidro, gradiente ou sombra
  pesada. Temas claros mantêm o vidro.

### 6.11 Estatísticas

Rota `/estatisticas` (standalone). Componentes em
`app/components/StatisticsView/`; estilo em `app/styles/statistics.css`.

- **Header compacto no mobile (`<= 720px`)**: duas linhas — voltar + navegador
  de período em pílula, e os presets em 5 colunas iguais. Alvos `>= 44px`,
  respeitando `--mobile-safe-*`. A granularidade (`Dia | Semana | Mês`) fica
  dentro da seção **Tarefas ao longo do tempo**, junto do título e do resumo;
  no mobile o resumo desce para a linha de baixo.
- **Gráficos cabem na tela**: `LineChart` encaixa até 32 pontos na largura real
  do container, reduz pontos e rótulos em séries densas e mostra a leitura da
  série ao tocar no gráfico (`.stats-linechart-readout`).
- **Mapa de atividade**: 12 meses no desktop; no mobile mostra ~6 meses,
  calculados pela largura do container, com total e rótulo de período
  recalculados.
- **Humor do dia**: frequência em grade compacta de emojis e notas em lista
  dividida, com os 5 primeiros dias visíveis e botão **Ver mais**.
- **Rotinas**: um único seletor `Rotinas | Subtarefas` controla os dois
  gráficos da seção (`RoutineChart` recebe `metric` da página).
- Textos usam pluralização real via `StatisticsView/format.ts`
  (`countLabel`, `formatNumber`), sem o padrão "(s)".

### 6.12 Halo (botões/campos escuros) e Border Beam dos cards do painel

`app/styles/halo.css` (fora do `@layer`, importado por último antes do layer
mobile; ignora o `/laboratorio` via `:not(:has(.ui-lab))`):

- **Halo Button** — só nos 5 temas escuros (`dark`, `catppuccin`,
  `obsidian-forge`, `midnight`, `dracula-night`). Botões de ação recebem
  superfície fosca (`--halo-surface`: `--color-theme-glass`), borda suave e o
  rim em gradiente mascarado (`--halo-rim`, 1,5px, `.62` em repouso → `1` no
  hover/foco), mais hover de 1px, press `scale(0.98)` e foco em anel duplo. O
  formato/raio/tamanho de cada botão é preservado. `.btn-primary`, "Hoje",
  login e FAB viram halo (e o texto volta a `text-primary`); estados
  selecionados/ativos (`.active`, `.is-active`, `.is-on`, `.is-paused`,
  `.pinned`, `aria-pressed`, `aria-selected`) mantêm o preenchimento de acento.
  Ficam de fora: células do calendário, swatches de tema, cards de checkbox,
  itens de menu, bolinhas de cor e controles só-texto/ícone sem superfície
  (títulos clicáveis, `Ver mais`, links de ação, disclosure, `×` de modal,
  setas de mover tarefa e o laboratório).
- **Halo Input** — mesma receita para campos dos temas escuros: preenchimento
  fosco por dentro e borda de 1px em gradiente por fora (`background-clip:
  padding-box, padding-box, border-box`) em `input`/`textarea`/`select` de
  texto (fora checkboxes/radios) e nos contêineres de busca
  (`.header-search`, `.emoji-picker-search`, `.mobile-search-panel`,
  `.time-blocking-time-trigger`), cujo input interno fica transparente.
- **Border Beam** — nos cards do painel (`[data-panel-card]`: Tarefas do dia,
  Rotinas, Pendências, Calendário, Projetos e Humor), em **todos os temas** e
  em mobile/desktop. `usePanelCardInteraction` marca
  `data-panel-card-active="true"` no card sob `pointerdown`/`focusin` e troca ou
  limpa ao clicar/focar fora; o `::before` desenha o feixe discreto de 9s
  (`panel-card-beam-sweep`), com cores só dos tokens e `prefers-reduced-motion`
  parado.

## 7. Layout e responsividade

- **Desktop** (`app/layouts/desktop/DesktopShell.tsx`): barra vertical de
  navegacao (72px) como unica barra, sempre vertical (sem versao horizontal),
  sidebar esquerda (328px; 352px no modo lunar), conteudo e backlog a direita
  (320px). A barra vertical pode auto-ocultar (`.auto-hide-bar-*`).
- **Mobile** (`app/layouts/mobile/MobileShell.tsx`): topbar fixa, FAB, sheets e
  drawers. Um unico `SurfaceHost` decide qual superficie esta visivel.
- **Semana no mobile**: o toque na data abre a folha da semana em **Time
  blocking** (`TimeBlockingView variant="day"`, um dia por faixa empilhada). No
  formato de dia o toque rola a página e abre o diálogo do bloco; arrastar e
  redimensionar ficam restritos ao mouse, e os horários são ajustados no
  diálogo. O icone ao lado do calendario, no cabecalho da folha, alterna para a
  **lista de dias** (visualizacao semanal anterior). Ver
  `app/components/TimeBlockingView/TimeBlockingTaskDialog.tsx`.
- Breakpoint de produto: **1024px** (mesmo valor de `MOBILE_BREAKPOINT` em
  `app/features/mobile/store/context.tsx` e da media query de `mobile.css`).
  Breakpoints de conteudo: 720px e 560px (lunacoes/estatisticas) e 360px
  (ajustes de topbar em telas muito estreitas). Nao invente novos breakpoints
  sem necessidade clara.

### 7.1 Barra auto-oculta (desktop)

Preferencia do usuario (`Agenda_auto_hide_bar`, ligada por padrao), consumida por
`app/shared/hooks/useAutoHideBar.ts`. No desktop a barra e sempre vertical
(`barOrientation` foi removido); o hook mantem suporte interno as duas
orientacoes. Com a preferencia ligada:

| Orientacao | O que anima | Conteudo escondido |
|---|---|---|
| horizontal (header) | `height` do slot → 0 | `translateY(-100%)` |
| vertical (nav esquerda) | `width` do slot → 0 | `translateX(-100%)` |

Regras:

1. **O layout acompanha a barra.** O espaco ocupado e animado ate 0 e o conteudo
   sobe/desloca junto; nao e uma barra flutuante. `slotStyle` (vindo de
   `naturalSize`, medido com `ResizeObserver`) e quem entrega a medida — nao
   troque por `position: fixed`.
2. `.auto-hide-bar-slot.is-hidden` aplica `overflow: hidden` para recortar o
   conteudo que deslizou para fora.
3. Antes da primeira medicao o slot vai com `transition: none`, para a barra nao
   piscar no primeiro frame.
4. Revela com o ponteiro a 10px da borda (`EDGE_ZONE_PX`); recolhe apos 420ms
   (`HIDE_DELAY_MS`) de saida.
5. Nao recolhe enquanto `.user-menu-panel` ou `.vertical-nav-search-panel`
   estiverem abertos dentro do slot; `Esc` e a saida da janela tambem recolhem.

### 7.2 Estado das superficies mobile

Fonte da verdade: atributos no container do shell.

| Atributo | Valores |
|---|---|
| `data-mobile-surface` | `menu`, `week`, `calendar`, `backlog`, `pages` |
| `data-mobile-behind-surface` | `week`, `calendar` (sheet que permanece visivel atras do backlog) |

Regras:

1. Visibilidade de menu/calendar/week/backlog/pages e controlada **somente** por
   esses atributos no CSS. Classe `.open` e proibida nesses seletores — o auditor
   reporta (`Mobile .open selector leaks`) e `tests/css-contracts.test.js`
   quebra.
2. Transicoes de estado passam pelo reducer de interacao
   (`features/interaction`), nao por dispatch direto (`check:arch` bloqueia).
3. Heuristicas de gesto (swipe horizontal, borda, voltar) ficam em
   `features/interaction/hooks` — bloqueado por `check:arch`.

### 7.3 Camadas (z-index)

Nao ha token de z-index; esta e a hierarquia em uso (menor → maior):

| z | Elemento |
|---|---|
| 40 | `.mobile-pages-topbar` |
| 50 / 60 | `.header` (desktop) / `.vertical-nav`, `.mobile-date-details` |
| 55 | `.mobile-topbar` |
| 56 / 57 / 58 | `.mobile-calendar-sheet` / `.mobile-week-sheet` / `.mobile-backlog-sheet` |
| 70 / 80 | tooltips de lua |
| 72 / 74 | overlay e sheet de Paginas no mobile |
| 80 | `.modal`, `.mobile-menu-overlay` |
| 81 | `.mobile-menu-drawer` |
| 85 / 90 | overlay / botao do FAB mobile |
| 96 | `.mobile-settings-screen` |
| 100 | `.modal-elevated` (confirmacao por cima de tela cheia) |
| 120 | `.user-menu-panel`, `.vertical-nav-search-panel` |
| 1000 | `.celebration-overlay` |

Valores `0`-`10` tambem aparecem, mas apenas para empilhamento local dentro de
um mesmo contexto (pseudo-elementos, badges, camadas de textura) — nao use para
overlays.

Regra: overlay novo entra em uma faixa existente; se precisar de valor novo,
documente aqui no mesmo PR.

## 8. Acessibilidade

- Foco sempre visivel (anel duplo descrito em §6.5), inclusive em
  `[data-surface="glass"]`.
- `prefers-reduced-motion: reduce` desliga as transicoes de paineis, auto-hide,
  celebracao, lunacoes e estatisticas. Animacao nova precisa desse bloco.
- `touch-action: pan-x pan-y` no `html/body`: pinch-zoom e double-tap ficam
  desativados por decisao de produto; descendants nao devem reativar.
- Viewport: `viewport-fit=cover` + `interactive-widget=resizes-content` +
  áreas seguras.
- Texto sempre em pt-BR, com `aria-*`/`title` nos botoes so-icone.

## 9. Tailwind: onde os tokens sao lidos

O projeto usa **Tailwind v4 (CSS-first)**: os utilitarios nascem do bloco
`@theme` em `app/styles/themes.css` e sao consumidos via `@apply` nas classes de
componente. Nao existe diretiva `@config` em `app/app.css`.

Consequencia pratica: `config/styles/tailwind.config.ts` **nao e carregado pelo
build**; ele e mantido porque `tests/tailwind-token-contract.test.js` valida que
todo token ali mapeia para `var(--color-theme-*)`. Portanto:

- token novo → primeiro em `@theme` (`themes.css`), depois (se fizer sentido)
  espelhar no config JS para o teste continuar coerente;
- nao confie em `theme.extend.spacing/shadow/backdropBlur` do config JS: nao
  geram utilitario no build.

## 10. Divida conhecida

1. `components.css` com ~4.4k linhas e 593 classes unicas no total do projeto.
   Dividir por feature **ao mexer**, sem big bang.
2. `z-index` magico (28 valores distintos nas variacoes de `app/styles/*.css`, sem token) — ver tabela em §7.3.
3. Tokens de duracao/easing definidos e nao usados (§3.4).
4. Config JS do Tailwind fora do build (§9) e tokens por tema duplicados em
   `@theme` (`--color-dark-*`, `--color-golden-hour-*`, ...) que ninguem consome;
   `--spacing-sidebar-left|right`, `--shadow-glass-dark|light`, `--font-display`
   e `--duration-*`/`--ease-*` tambem estao sem uso.
5. `[data-theme="light"]` e `[data-theme="dark"]` continuam no CSS como aliases
   legados, mas nao existem em `ThemeName`; `paper`, `midnight` e `dracula-night`
   nao tem espelho em `@theme`. Consolidar quando algum deles for tocado.
6. `docs/CSS_AUDIT_BASELINE.json` esta antigo (4.620 linhas) frente ao atual
   (9.088 linhas): regenere com
   `node scripts/css-audit.mjs --json docs/CSS_AUDIT_BASELINE.json`
   quando o diff for aceitavel.

## 11. Guardrails e checklist de PR de UI

Comandos:

```bash
npm run css:lint    # stylelint (at-rules do Tailwind, hex invalido, duplicatas) — falha o CI
npm run css:audit   # relatorio: tamanho, !important, leaks de escopo de vidro e de .open
npm run css:check   # os dois acima
npm run check:arch  # fronteiras de camada + regras de gesture/mobile — falha o CI
npm run validate    # arch + docs + typecheck + css + build + testes
```

`css:audit` e **diagnostico** (nao retorna erro); quem barra leak e o
`tests/css-audit-contract.test.js`.

Testes de contrato relevantes: `tests/css-contracts.test.js`,
`tests/css-audit-contract.test.js`, `tests/tailwind-token-contract.test.js`,
`tests/theme-selection.test.js`, `tests/theme-time.test.js`,
`tests/crystal-surface-only.test.js`, `tests/mobile-surface-props.test.js`.

Testes de contrato que leem CSS/estrutura visual falham de forma ruidosa quando
alguem muda `.open`, escopo de vidro ou tokens. Se um PR precisa editar esses
testes, o diff do teste faz parte da revisao — nao e so manutencao.

Antes de abrir PR com mudanca visual, confirme:

- [ ] nada de hex solto: usei `var(--color-theme-*)` / utilitario `theme-*`;
- [ ] testei claro **e** escuro, desktop **e** mobile (1024px);
- [ ] `hover`, `focus-visible`, `active` e `disabled` existem no controle novo;
- [ ] alvo de toque mobile >= 44px;
- [ ] regra de vidro escopada em `[data-surface="glass"]`;
- [ ] superficie mobile dirigida por `data-mobile-surface` (sem `.open`);
- [ ] animacao nova respeita `prefers-reduced-motion`;
- [ ] se criei tema, segui o checklist de §5 (incluindo o script de `root.tsx`);
- [ ] `npm run css:check` e `npm test` passam;
- [ ] se introduzi z-index fora da tabela, atualizei §7.3;
- [ ] se a mudanca e de produto/feature, o design dela esta em
      `docs/DESIGN.md` (decisão + link para o componente).
