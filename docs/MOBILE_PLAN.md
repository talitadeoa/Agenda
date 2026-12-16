# Plano Mobile Consolidado (Fonte Unica)

Atualizado em: 16 de dezembro de 2026

Status: ativo

Este documento consolida:
1. diagnostico de acoplamento/responsividade mobile
2. historico da Fase 1A concluida
3. roadmap de implementacao
4. prioridade de proximo passo

## Objetivo

Estabilizar interacoes mobile e reduzir regressao por acoplamento entre estado, gestos e camada visual.

## Estado consolidado (repo atual)

### Ja concluido

1. `activeSheet` foi unificado e inclui `backlog`.
2. Estado duplicado de backlog foi removido.
3. Flags mobile de superficie sao derivadas de `activeSheet`.
4. `MobileShell` expoe `data-mobile-surface`.
5. CSS mobile reage a `data-mobile-surface`.

### Ainda pendente

1. `app/features/interaction` existe e ja concentra a superficie ativa; a migracao de transicoes ainda esta parcial.
2. `app/features/mobile/store/context.tsx` (338 linhas) ainda concentra parte do estado de UI e das transicoes.
3. A logica de gesto saiu dos componentes de layout; falta cobrir os fluxos com e2e mobile.
4. Overlays ja renderizam via `SurfaceHost` (`app/layouts/mobile/SurfaceHost.tsx`).
5. `z-index` e `pointer-events` seguem espalhados em `app/styles/mobile.css`.
6. `scripts/check-arch.mjs` ja bloqueia gesto inline em `context.tsx`, `MobileShell.tsx` e `PagesSheet.tsx` e acesso a internals de store; faltam regras para o restante de interaction.
7. Nao existem e2e mobile dos fluxos criticos.

### Semana mobile (time blocking)

1. [x] Toque na data abre a folha da semana em Time blocking (`variant="day"`,
   um dia por faixa empilhada).
2. [x] Ícone ao lado do calendário alterna para a lista de dias (visualização
   semanal anterior); a escolha fica em `mobileWeekLayout` e a grade é o padrão.
3. [x] Cabeçalho da folha com navegação de semana, `Hoje`, formato, calendário e
   fechar; calendário aberto pela folha volta para a grade no dia escolhido.
4. [ ] Cobrir o fluxo (grade ⇄ lista, arrastar bloco entre dias) em e2e mobile.

### Progresso recente (PR 2, concluido)

1. Swipe do shell de paginas foi extraido para hook de interaction.
2. Swipe do overlay do `PagesSheet` foi extraido para hook de interaction.
3. Swipe-to-delete de itens de pagina foi extraido de `context.tsx` para hook de interaction.
4. Gestos gerais de superficie (touch start/end) foram extraidos para hook de interaction.
5. Drag do backlog (pointer move/up + snap + close threshold) foi extraido para hook de interaction.
6. Heuristicas de gesto/drag foram centralizadas em `gestureUtils.ts` com testes de contrato.
7. `check-arch.mjs` ganhou regras para bloquear retorno de gesto inline nos fluxos criticos e acesso indevido a internals de store.

## Diagnostico atual (sintese)

1. O ponto critico de estado duplicado foi resolvido; a superficie ativa vive em `features/interaction`, mas a decisao de transicao ainda passa pelo provider mobile.
2. As heuristicas de gesto estao centralizadas em `features/interaction/hooks` (`gestureUtils.ts`), com testes de contrato.
3. A camada visual de overlays ja usa `SurfaceHost`; o que resta e o `z-index` hardcoded distribuido.
4. A cobertura atual de testes mobile nao cobre os fluxos de interacao criticos (swipe/navigation/overlay) em e2e.

## Corte objetivo: mobile vs interaction

### Deve subir para `features/interaction`

1. Maquina unica de superficies: `none | menu | calendar | backlog | pages`.
2. Reducer de transicoes com invariantes (uma superficie ativa por vez; fechamento previsivel).
3. Comandos de alto nivel (`openSurface`, `closeSurface`, `toggleSurface`, `reset`).
4. Gesture engine desacoplado de layout (eventos pointer/touch -> intents).
5. Testes de contrato de transicao e regras arquiteturais associadas.

### Deve ficar em `mobile`

1. Composicao de UI (`MobileShell`, drawers, sheets, headers, FAB).
2. Binding de eventos de UI para comandos de interaction.
3. Renderizacao de overlays/sheets via host/composicao.
4. Estilo e tokens visuais por superficie.

## Roadmap

### Fase 1A (concluida)

1. Unificacao de estado de superficie.
2. Remocao de duplicacao de backlog.
3. Bridge CSS/estado via `data-mobile-surface`.

### Fase 1B (proxima, prioridade alta)

1. [x] Criar `features/interaction` com reducer unico de superficie.
2. [x] Adaptar `useMobileUI`/provider para usar interaction por baixo sem quebrar API publica.
3. [~] Migrar backlog/menu/pages para comandos de interaction (parcial; superficie ja migrada).
4. [ ] Padronizar intencao dos swipes:
- notes -> pages (esquerda)
- pages -> notes (direita)
- overlay de pages (direita) fecha/volta conforme contexto

### Fase 2

1. [x] Extrair `SurfaceHost` para centralizar overlays/sheets mobile.
2. Introduzir tokens de camada e remover `z-index` hardcoded distribuido.
3. Modularizar CSS mobile por superficie e remover regras mortas/duplicadas.

### Fase 3

1. Expandir `scripts/check-arch.mjs` para bloquear:
- estado de superficie fora de `features/interaction`
- logica de gesto fora de interaction
- dependencia cruzada indevida entre `layouts/mobile` e internals de store
Status: [~] regras de internals + gestos criticos adicionadas; faltam cenarios e2e para cobertura de runtime.
2. [~] Adicionar testes de contrato de interaction (helpers de gesto ja cobertos; faltam cenarios e2e).
3. Adicionar e2e mobile (Playwright) para fluxos criticos.

### Fase 4

1. Integracao de plugins Capacitor (StatusBar, SplashScreen, Keyboard, App, Haptics, Share).
2. Validacao em dispositivo real iOS/Android.

## Proximo passo mais importante (recomendado)

Concluir Fase 1B, PR 2: extracao de gestos para hooks internos de interaction + remocao de logica de gesto dos componentes de layout.

### Entregaveis minimos do PR 2

1. Extrair handlers de swipe/drag de `MobileShell` e `PagesSheet` para hooks internos de interaction.
2. Reduzir `context.tsx` para concentrar apenas orquestracao e comandos.
3. Garantir que o layout mobile apenas conecta eventos de UI aos hooks/comandos.
4. Cobrir os hooks/fluxos extraidos com testes de contrato.

### Definicao de pronto do PR 2

1. Nenhum fluxo critico de swipe depende de heuristica inline em componentes de layout.
2. `MobileShell.tsx` e `PagesSheet.tsx` ficam focados em composicao/renderizacao.
3. API publica mobile permanece estavel.
