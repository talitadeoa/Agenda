# Próximos passos — guia de execução

Documento de trabalho para as correções e melhorias que ficaram pendentes.
Complementa `docs/REFACTORING_MAP.md` (que é o inventário por fatia); aqui a
ordem é por **prioridade de risco/impacto**, com mecanismo, correção sugerida e
verificação para cada item.

**Gate obrigatório em todo item:** `pnpm run validate`
(arquitetura + docs + typecheck + css + build + `pnpm test`).

**Como usar:** escolha UM item, leia os arquivos citados, aplique, rode o gate,
marque o checkbox e escreva no commit o que mudou. Não misture itens na mesma
mudança.

---

## P1 — Bug: título de página pode não persistir

- [ ] Corrigir a corrida no `updatePage` do store de pages

**Arquivo:** `app/features/pages/store/context.tsx` (`updatePage`, ~linha 239–307)

**Mecanismo (confirmado lendo o código):**
1. `updatePage(id, { title })` cai em `isTextOnlyUpdate` e chama
   `debounced.schedule(id, { title })`.
2. `useDebouncedUpdate.schedule` (`app/shared/hooks/useDebouncedUpdate.ts:22`)
   faz `pendingRef.current.set(id, value)` — **substitui** o pendente por id.
3. Se, dentro da janela de 350ms, chegar `updatePage(id, { content })`
   (o usuário foi direto digitar o conteúdo), `schedule(id, { content })`
   sobrescreve o `{ title }` pendente.
4. Resultado: o título só existe no estado otimista em memória; no primeiro
   reload ele volta ao valor antigo do banco.

O store de notes escapa disso porque qualquer update estrutural
(`completed`, `parentId`) chama `debounced.flush(id)` antes — mas no pages
`PageUpdates` só tem `title`/`content`/`updatedAt`, então o branch
`!isTextOnlyUpdate` é praticamente código morto e **nada nunca dá flush**.

**Correção sugerida (mínima):** ao agendar, enviar sempre o estado completo
atual da página, não só o campo alterado. `pagesRef.current` já contém o valor
otimista (o setter espelhado roda antes):

```ts
if (isTextOnlyUpdate) {
  const current = pagesRef.current.find((page) => page.id === id);
  debounced.schedule(id, {
    title: current?.title,
    content: current?.content,
  });
  return;
}
```

Assim, renomear e digitar conteúdo dentro da janela persiste os dois campos
(o segundo schedule leva título + conteúdo juntos).

**Alternativa (mais geral, se outros stores tiverem o mesmo risco):** adicionar
`get(id)` ao `useDebouncedUpdate` e mesclar no `schedule`
(`schedule(id, { ...get(id), ...value })`). Só faça isso se o notes/backlog
também precisarem — hoje eles têm o flush como válvula.

**Teste que deveria existir:** extrair a montagem do payload para uma função
pura em `app/features/pages/domain/` (ex.: `mergePageUpdate(current, updates)`)
e testá-la em `tests/`:
- caso 1: `{title}` seguido de `{content}` → payload final tem os dois
- caso 2: só `{content}` → mantém o título atual
- caso 3: página inexistente → não quebra

**Definição de pronto:** teste cobrindo os 3 casos passa; `pnpm run validate`
verde; comportamento manual: renomear e digitar conteúdo rápido → reload
mostra os dois.

---

## P2 — Testes de componente/e2e (o maior buraco)

- [ ] Instalar jsdom + Testing Library e criar a primeira camada de teste de UI
- [ ] Cobrir 3–4 fluxos críticos

Hoje **não existe nenhum teste de componente ou e2e** — só unidade/contrato.
Toda a UI interativa (drag reorder, dialogs, navegação do calendário, swipe)
está sem rede. Foi justamente por isso que o bug do item P1 passou.

Passos sugeridos:
1. Adicionar `jsdom`, `@testing-library/react`, `@testing-library/user-event`
   em devDependencies e um script `test:ui` (ou integrar ao `pnpm test` com
   ambiente jsdom para os arquivos `*.dom.test.jsx`).
2. Primeiros fluxos a cobrir (ordem de risco):
   - `useConfirmDialog` + `ConfirmDialog`: abre, confirma, cancela (barato e
     cobre o refactor já feito)
   - store de pages via provider montado: o cenário do P1
   - swipe-to-delete de nota/backlog
   - navegação do calendário (mês/semana/hoje) sem quebrar seleção
3. Manter os testes de unidade/contrato como estão — a camada nova é adicional.

**Definição de pronto:** `pnpm test` roda unidade + componente; CI local verde.

---

## P3 — Estrutural (mais linhas, mais risco)

- [ ] Dividir o god-store de notes
  - `app/features/notes/store/context.tsx` (1160 linhas) concentra welcome
    onboarding + geração de rotinas + subtasks + debounce + realtime.
  - Direção: extrair welcome-onboarding e a geração de rotinas para hooks
    próprios (`useWelcomeOnboarding`, `useRoutineNoteGeneration`) mantendo o
    contrato público de `useNotes` intacto. Não mexer no realtime por data.
- [ ] Aposentar as prop-bags da agenda
  - `app/routes/agenda/useAgendaController.ts` (1083 linhas) monta 30+ props à
    mão via `viewProps.ts`/`workspaceProps.ts`.
  - Direção: agrupar por superfície e/ou passar seletores direto para as views;
    medir antes de cortar (há testes de `*Props` que pinam o formato atual —
    atualizar junto).
- [ ] `MobileShell` reimplementa `handleAddBacklogItem` (`app/layouts/mobile/MobileShell.tsx`)
  - O controller já expõe `addBacklogItemAndFocus`; repassar em vez de duplicar.
- [ ] `MobileShell.createMobileSurfaceHostProps`: memo com 53 inputs / 55 deps
  - O memo nunca evita re-render (todas as deps estão no objeto). Remover ou
    quebrar por superfície (~30 linhas).
- [ ] Header duplicado mês/semana no `CalendarView.tsx`
  - Extração pura de `renderNav` + grupo Mês/Semanal/Hoje (~30 linhas).

---

## P4 — Polimento mecânico (baixo risco)

- [ ] `PagesView.applyFormat` / `handleContentKeyDown`: if-chains → mapas
      `{ b: "bold", i: "italic", u: "underline" }`
- [ ] `LunarNotesAccordion.getMainPhase`: if-ladder → tabela de palavras-chave
- [ ] `WeekSheet.renderDay`: pré-computar labels nos `sections` memo (hoje
      reparseia datas a cada render)
- [ ] Labels de data pt-BR: consolidar os 3 formatos divergentes em
      `dateUtils` (MobileShell, WeekSheet, LunarNotesAccordion) — cuidado para
      não mudar texto visível
- [ ] `RoutineRow`: `pendingTitleRef`/`pendingSubtasksRef`/`localSubtasks`
      espelham props com 3 efeitos de sync → consolidar num commit debounced
      (precisa adicionar `flush` ao `useDebouncedCallback`)
- [ ] Chevrons SVG: só extrair se preservar size/strokeWidth/strokeLinecap de
      cada site (não são byte-idênticos)

**Decisões já tomadas (não refazer):**
- `welcomeOnboarding.ts` fica com query raw (upsert customizado com
  `onConflict`+`ignoreDuplicates` não cabe no adapter atual).
- `sanitizePageContent` fica com a máquina de regex (código isomórfico que roda
  em Node/SSR; trocar por DOM exigiria jsdom no runtime).

---

## P5 — Tipos do banco

- [ ] Gerar `app/api/database.types.ts` a partir do schema do Supabase
      (`supabase gen types typescript`) em vez de manter à mão
  - Elimina a classe de bug em que o tipo local diverge do schema real
    (ex.: coluna nova que o `select` não pega — foi o caso do `parent_id` em
    `fetchLunarNotesByRange`, já corrigido).

---

## Ordem recomendada de ataque

1. **P1** (bug + teste) — barato e de maior risco de mordida.
2. **P2** (infra de teste) — habilita cobrir o resto com segurança.
3. **P3** estrutural — fazer em pedaços, um por commit.
4. **P4** polimento quando sobrar fôlego.
5. **P5** quando houver acesso ao schema.

Cada passo: um commit, gate verde, item marcado, `docs/REFACTORING_MAP.md`
atualizado se a fatia correspondente mudar.

---

## Frentes novas (fora do escopo de refatoração)

- **Notificações locais no mobile** — ver [docs/NOTIFICATIONS_PLAN.md](./NOTIFICATIONS_PLAN.md).
  O item 1 do plano (`pnpm add @capacitor/local-notifications` + `cap sync`) mexe
  nos projetos iOS/Android e requer aval explícito.
