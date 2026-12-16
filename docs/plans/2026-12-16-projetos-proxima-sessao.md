# Prompt para a próxima sessão — Projetos

> **Atualização (2026-12-16, sessão seguinte):** os itens 1–5 da seção "O que
> falta" foram implementados: agendar tarefa do projeto para hoje (sem remover
> do backlog, via `notes.project_id`/`notes.source_id`), arquivar/restaurar pela
> UI com lista de arquivados, reordenar projetos e tarefas (drag +
> `backlog.order`), seções editáveis e acessibilidade mobile (alvos 44px, área
> de toque do seletor de cor). Falta apenas a validação manual no app (item 6)
> e aplicar `data/notes_project_link_migration.sql` no Supabase. Ver
> `docs/plans/2026-12-16-projetos-design.md` §6.

> Cole o bloco abaixo como primeira mensagem de uma nova sessão do Claude Code
> neste repositório (`/Users/talitaaraujo/GitHub/agenda`).

---

## Contexto

Estamos implementando a feature de **Projetos** no app Agenda (React 19 +
React Router 7 + Supabase). A referência de UX é o **Things 3** — importamos o
vocabulário (folha contínua, hierarquia por tipografia, uma cor de estrutura,
anel de progresso), não a marca.

O desenho completo está em `docs/plans/2026-12-16-projetos-design.md`. Leia
esse arquivo primeiro. A parte visual está documentada em `docs/DESIGN.md` §6.3
e a arquitetura em `docs/ARCHITECTURE.md` (seção "Projetos").

## Estado atual (implementado e verde)

- Banco: `data/projects_migration.sql` (`projects` + `backlog.project_id` +
  `backlog.section`), tipos em `app/api/database.types.ts`, API em
  `app/api/projects.ts`, realtime em `app/api/realtime.ts`.
- Feature: `app/features/projects/` (store, sync, hooks `useProjects`,
  `useProjectTasks`, `useProjectSummaries`, domínio em
  `domain/projectProgress.ts`).
- UI: `app/components/ProjectsView/` (lista por área + detalhe) e
  `app/components/ProjectProgressRing/`; estilos em `app/styles/projects.css`.
- Rotas: `/projetos` e `/projetos/:projectId` dentro do `agenda-shell`; aba no
  Header, VerticalNav e drawer mobile; deep link e seleção sincronizada.
- Tarefas do projeto são itens do `backlog` (`projectId`); progresso derivado,
  nunca persistido, `ratio: null` sem tarefas.
- **Rotinas ligadas a projeto**: `Routine.projectId` guardado no
  `frequency_config`; seletor "Projeto (opcional)" no editor de rotinas; seção
  "Rotinas" no detalhe do projeto com criar (`+ Nova rotina`) e desvincular.
- Excluir projeto desvincula as tarefas (elas voltam para as Pendências) e
  pede confirmação; Pendências esconde itens com `projectId`.
- CSV/backup e sync pós-login incluem projetos; MCP e script de backup também.
- Gate: `npm run validate` verde (662 testes). O build e o typecheck passam.

## O que falta / próximos passos (em ordem sugerida)

1. **Agendar tarefa do projeto para hoje** — o fluxo atual
   (`moveBacklogToNotes` em `app/routes/agenda/useTaskInteractions.ts`) cria a
   nota e **remove** o item do backlog; aplicado a projeto, apagaria a tarefa.
   Resolver com `notes.project_id` (ou `source_id`) e decidir: a tarefa sai do
   projeto ao agendar (conclui o item) ou fica e só ganha uma ocorrência no dia?
2. **Arquivar pela UI** — o campo `archived` existe e o backup carrega; falta o
   menu no detalhe do projeto e o filtro já ignora arquivados.
3. **Reordenar** projetos (drag) e tarefas dentro do projeto.
4. **Seções** — `backlog.section` já é persistido e agrupado, mas ainda não há
   UI para criar/renomear seções.
5. Revisão de acessibilidade/tema (contraste nos 8 temas, `:focus-visible` no
   botão de excluir, alvos de 44px no mobile).
6. Rodar o app (`npm run dev`) e validar os fluxos: criar projeto, tarefa,
   rotina, excluir com confirmação, mobile lista→detalhe.

## Regras do repositório que valem lembrar

- `npm run validate` é o gate antes de qualquer entrega; durante o loop use
  `npm run test:file -- tests/<arquivo>.test.js`.
- pt-BR em UI, commits e docs; commits pequenos e imperativos.
- Cores só via `var(--color-theme-*)`; mobile com `data-mobile-surface` (nunca
  `.open`); alvos ≥44px; respeitar `prefers-reduced-motion`.
- `@api/client` só em `app/api/`; `shared/` não importa `api/core/features`.
- Há outras sessões trabalhando no mesmo repo (painel `/painel`, refactors de
  `StandaloneShell`, `dayProgress`). **Não edite arquivos fora do escopo de
  Projetos sem checar `git status`/`git diff` antes**, e prefira abas de
  navegador novas quando validar UI.

## Primeiro comando sugerido

```bash
git status --short
npm run validate
```

Depois abra `docs/plans/2026-12-16-projetos-design.md` e escolha **um** item da
seção "O que falta" para atacar.
