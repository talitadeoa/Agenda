# Plano: melhoria do desenvolvimento por agentes

<!-- docs-lint: allow-missing-paths: plano historico; cita arquivos de outro estado do repo. -->

Data: 2026-12-17
Status: itens 1–6 implementados; restam itens opcionais/revisão manual.

## Contexto

O repo já tinha boa base para agentes (`CLAUDE.md`, `docs/AGENT_RECIPES.md`,
`check:arch`, `docs:lint`, `npm run validate`, MCP de dados). O gargalo não era
"achar código" (407 arquivos, ~48k LOC — cabe no contexto via grep/glob/typecheck),
e sim informação que apodrece (docs divergentes, âncoras de linha), regra que só
existe em prosa, entrypoint que só o Claude lia e MCP com schema escondido.

Decisão registrada: **não usar RAG/embeddings para código**. O codebase é pequeno,
com nomes exatos; busca léxica + TypeScript resolvem melhor, sem índice
desatualizado nem infra. Onde busca semântica agrega valor é nos **dados** da
agenda, papel do MCP.

## O que foi implementado e por quê

### 1. `AGENTS.md` canônico
- **O que:** `AGENTS.md` como fonte única; `CLAUDE.md` só importa (`@AGENTS.md`).
- **Por quê:** OpenCode, Codex e Cursor leem `AGENTS.md`; o Claude lê `CLAUDE.md`.
  Uma fonte evita duplicação/drift. O `INSTRUCTIONS` do MCP já citava um
  `AGENTS.md` que não existia.
- **Correção:** `AGENTS.md` estava no `.gitignore` (herança de "instruções por
  máquina") e não era versionado — removido do ignore e commitado.

### 2. Docs sem divergências e com âncoras por símbolo
- **O que:** corrigidas as 10 divergências entre `docs/ARCHITECTURE.md` e o código;
  `docs/AGENT_RECIPES.md` passou a citar `arquivo#Símbolo` em vez de linha;
  seção "Divergências" removida; `docs:lint` valida `arquivo#Símbolo` (símbolo
  precisa existir no conteúdo) e varre também `AGENTS.md`/`CLAUDE.md`.
- **Por quê:** número de linha rotaciona a cada commit; lista de divergências é
  dívida que o agente lê sem saber se confia. Símbolo é estável e verificável.

### 3. `check:arch` guardando regras que só existiam em prosa
- **O que:** novas regras para rota top-level fina (sem `@api/*`, `fetch`,
  `localStorage`), mappers fora de `app/features` (`mapDb*`/`toDb*` e
  payload/realtime), estrutura padrão de `store/` por feature com allowlist
  explícita (`celebration`, `interaction`, `mobile`). Teste de composição valida
  provider montado **e** ordem de aninhamento JSX contra `FEATURE_PROVIDER_ORDER`.
- **Por quê:** cada regra automatizada é uma coisa que o agente não precisa
  carregar no contexto nem lembrar; o gate avisa com arquivo/linha.
- **Bônus:** mappers legados de `metas`/`routines`/`pages`/`projects` foram
  movidos para `app/api` e a allowlist removida.

### 4. Skills por receita
- **O que:** `.claude/skills/` com `add-feature-slice`, `add-supabase-table`,
  `add-mcp-tool`, `add-route`; `AGENTS.md` aponta para elas.
- **Por quê:** *progressive disclosure* — o prompt base fica curto e o
  passo-a-passo específico entra só quando a tarefa pede, com checklist e
  comandos de verificação padronizados para qualquer cliente.

### 5. MCP "mastigado" (só dados)
- **O que:** `agenda_schema`, `agenda_day` (alias `agenda_today` com árvore de
  subtarefas + humor), `agenda_project` (tarefas, notas, rotinas, progresso),
  `agenda_search_all`, `fields` no `agenda_list`, `dry_run` nas escritas,
  `annotations`, resources (`agenda://schema` + docs). `agenda_toggle_task`
  grava/limpa `completed_at`; `buildSearchOr` endurece `ilike`; `restWrite` faz
  fallback quando `routines.order` não existe em produção.
- **Por quê:** menos chamadas, menos erro de coluna, menos tokens em linhas cruas.
  Schema descobrível reduz tentativa-e-erro; `dry_run` alinha com o fluxo
  "mostre antes de confirmar". Não virou MCP de código: ferramentas de arquivo
  + `check:arch` já cobrem, e um MCP de código ficaria obsoleto.

### 6. Tarefas-tipo (avaliação do setup)
- **O que:** `docs/AGENT_EVALS.md` com 4 cenários de referência (campo em
  `notes`, feature slice, tool MCP, rota), prompts, critérios de aceite, sinais
  de tropeço e tabela de registro.
- **Por quê:** mede o processo, não o app. Um agente novo entregando com
  `validate` verde sem ajuda indica que docs/checks/skills estão bons; onde ele
  tropeça vira teste, regra, receita ou skill.

### 7. Testes enxugados/unificados
- **O que:** 93 → 87 arquivos (depois 658 testes no total). Removido
  `smoke.test.js`; navegação unificada em `tests/navigation.test.js`; rotinas
  pequenas unificadas em `tests/routines-domain.test.js` e
  `tests/routines-frequency.test.js`; composição condensada; duplicatas exatas
  removidas (`shouldShowGoToToday`, `toPageFromRealtimeRow` em `pages-pinned`).
- **Por quê:** menos arquivos e asserts redundantes = suíte mais rápida de ler,
  rodar e manter; cobertura preservada.

## O que falta (opcional / fora do escopo)

| Item | Estado | Por que faria sentido |
|---|---|---|
| Rodar as 4 tarefas-tipo em sessões limpas e preencher a tabela | não feito | Único jeito de medir de verdade se o setup funciona com agente novo; cada tropeço vira melhoria concreta |
| Regra de negócio em `app/routes/agenda/*` | revisão manual | Só a heurística top-level é automatizada; subpastas ainda podem acumular lógica sem o check perceber |
| Mais consolidação de testes | opcional | Restam sobreposições leves (`theme-selection`/`theme-time`, `metas-mappers`/`metas-sanitize`, `css-contracts`), não duplicatas exatas — ganho pequeno, risco de mexer em contrato de CSS |
| Rodar `npm run mcp:check` em ambiente real | não feito nesta rodada | Smoke de leitura com `.env` real valida as ferramentas novas contra o Supabase; testes cobrem só invariantes sem rede |

## Arquivos do working tree fora deste plano

Na última verificação havia 4 arquivos modificados não relacionados a este plano
(`app/layouts/mobile/MobileShell.tsx`, `app/styles/components.css`,
`app/styles/mobile.css`, `app/styles/projects.css`), deixados intocados.

## Próximos passos sugeridos

1. Rodar os cenários de `docs/AGENT_EVALS.md` (um por sessão limpa) e registrar.
2. Para cada tropeço: ajustar skill/receita ou adicionar check/teste.
3. Opcional: endurecer `check:arch` para `app/routes/agenda/*` e revisar os
   testes com sobreposição leve.
