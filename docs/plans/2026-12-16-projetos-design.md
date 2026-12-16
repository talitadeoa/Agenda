# Projetos — coleções de tarefas com objetivo

Status: implementado. Documento de desenho da feature (dados, telas e
decisões). Complementa [DESIGN.md](../DESIGN.md) §6.3 (visual) e
[ARCHITECTURE.md](../ARCHITECTURE.md) (camadas).

## 1. Problema

O app organiza o dia (notas + rotinas), o que vem depois (Pendências) e o
conhecimento solto (Páginas), mas não tem o conceito de **projeto**: um objetivo
com começo, tarefas e um fim visível. Sem ele, um objetivo grande vira um monte
de pendências soltas, sem progresso nem contexto.

Referência de UX pedida pela usuária: o Things 3 (Cultured Code). A inspiração é
de **vocabulário** — calma, hierarquia por tipografia e uma única cor de
estrutura —, não de marca. O spec completo de referência foi traduzido para os
tokens do app, sem copiar assets, tipografia (SF Pro → Inter) nem a pizza de
progresso (usamos anel).

## 2. Decisões

| Decisão | Por quê |
|---|---|
| Tarefas continuam em `backlog`, ligadas por `backlog.project_id` | Não cria segunda lista de tarefas; o que muda no projeto aparece na Pendência e vice-versa. Pendência solta (sem projeto) não muda em nada. |
| Progresso **derivado**, nunca persistido | Um percentual gravado diverge assim que uma tarefa muda. `computeProjectProgress` devolve `{completed,total,ratio}` e `ratio: null` sem tarefas — nunca 100% de graça. |
| Aba própria (`AgendaTab = "projects"`) com rotas `/projetos` e `/projetos/:projectId` | Dentro do `agenda-shell`, herda providers; URL compartilhável e seleção sincronizada. |
| Área como texto livre no projeto (`projects.area`) | Agrupa a lista lateral sem tabela extra; "Projetos" é o grupo de quem não tem área. |
| Seção como texto na tarefa (`backlog.section`) | Headings do projeto (ex.: "Esta semana") na ordem em que aparecem. |
| Cor por índice 0..5 derivada dos tokens de acento | Mesma paleta do Time blocking; funciona nos 8 temas sem hex novo. |
| Pendências esconde tarefas com projeto | O mesmo item em dois lugares quebra a leitura do dia. O projeto é a casa da tarefa. |
| Arquivar em vez de excluir | Excluir é destrutivo e pode deixar tarefas órfãs; arquivar tira das listas ativas. |
| Excluir desvincula as tarefas | Pendências esconde itens com `projectId`; sem desvincular, excluir o projeto faria as tarefas desaparecerem. A confirmação avisa que elas voltam para as Pendências. |
| Rotina ligada a projeto (`Routine.projectId`) | Pedido da usuária: rotina e projeto se cruzam. A rotina continua recorrente e nasce no dia; o projeto só organiza. Guardado no `frequency_config` (sem coluna/migração nova). Rotinas **não** entram no progresso — progresso conta tarefas, não hábitos. |
| "Agendar para hoje" **pendenciado** | `moveBacklogToNotes` hoje remove o item do backlog — aplicado a projeto, apagaria a tarefa. Exige `notes.project_id`/`source_id` antes. |

## 3. Dados

```sql
create table projects (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users not null,
  name text not null default 'Novo projeto',
  description text not null default '',
  area text not null default '',
  color integer not null default 0,   -- 0..5
  archived boolean not null default false,
  "order" integer not null default 0,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

alter table backlog add column project_id uuid;   -- nullable
alter table backlog add column section text;      -- nullable
```

Migração: `data/projects_migration.sql` (idempotente, com RLS e realtime) e
[`docs/MIGRATIONS_SUPABASE.md`](../MIGRATIONS_SUPABASE.md) §11.

Regras puras em `app/features/projects/domain/projectProgress.ts`:
`selectProjectTasks`, `computeProjectProgress`, `buildProjectProgressSummaries`,
`groupProjectsByArea`, `sortProjectsByOrder`, `filterProjects`,
`splitProjectTasks`, `groupTasksBySection`.

Backup CSV: linhas `type=project` (nome, descrição, área, cor, arquivado) e, no
backlog, `projectId`/`projectSection`. Backup antigo (sem as colunas) não toca
nos projetos locais — mesmo padrão de `hasDayMoodColumns`.

## 4. Contrato público para outras telas

```ts
useProjects()        // { projects, selectedProject, selectedProjectId, addProject,
                     //   updateProject, deleteProject, reorderProjects, selectProject, isLoaded }
useProjectTasks(id?) // { tasks, pending, completed, sections, progress }
useProjectSummaries()// { summaries: [{ project, completed, total, ratio }], loading }
```

`useProjectSummaries` existe para o painel e qualquer badge: quem consome não
precisa saber que as tarefas moram no backlog. `ratio` é `null` quando não há
tarefas — o consumidor mostra "—", nunca 100%.

## 4.1 Rotinas e projetos

- `Routine.projectId` é opcional e vive dentro do `frequency_config`
  (`projectId`), como o horário — não exige coluna nem migração.
- O editor de rotinas (menu de rotinas e diálogo do Time blocking) tem
  "Projeto (opcional)" com a lista de projetos ativos.
- O detalhe do projeto mostra as rotinas vinculadas e permite criar uma rotina
  já no projeto (`+ Nova rotina`) ou desvincular (`×`), sem apagar a rotina.
- Progresso do projeto ignora rotinas: hábito não é tarefa.

## 5. Telas

- **Sidebar** (264px): "Projetos" + botão `+`; grupos por área (11px, uppercase,
  `text-secondary`); item com anel de 16px, nome 14px/500 e ponto de cor.
  Ativo = `surface-muted` + peso 600, sem barra lateral nem gradiente.
- **Detalhe** (folha, `max-width: 720px`): anel de 24px + título 30px/600
  (input sem borda) + excluir no hover/focus; nota 16px `text-secondary`;
  linha de meta (`N tarefas · M concluídas`) e escolha de cor; seções 15px/600
  `accent-strong` com linha de 1px; tarefas em linha de 44px sem card;
  "Concluídos" colapsado com contagem.
- **Vazio**: sem ilustração — ícone de linha a 50%, título 16px, ajuda 13px e
  um botão de texto.
- **Mobile** (≤1024px): topbar própria (`MobileProjectsTopbar`) com voltar,
  título e `+`; lista → detalhe; alvos ≥44px; sem FAB. Acesso também pelo
  drawer ("Projetos").

## 6. Próximos passos (estado)

1. ~~Agendar tarefa do projeto para hoje preservando o vínculo~~ —
   implementado com `notes.project_id`/`notes.source_id`; a tarefa permanece no
   projeto e a nota do dia é a ocorrência.
2. ~~Arrastar para reordenar projetos/tarefas dentro do projeto~~ —
   implementado (`useDragReorder` + `backlog.order`).
3. ~~Arquivar pela UI~~ — implementado (Arquivar/Restaurar + aba Arquivados).
4. ~~Seções editáveis~~ — implementado (renomear/remover/criar seção, seletor
   na tarefa).
5. Progresso considerando rotinas — **fora de escopo** por decisão (progresso
   conta tarefas, não hábitos).
