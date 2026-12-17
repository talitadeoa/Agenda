# Tarefas-tipo para avaliar o setup de agentes

Cenários fixos para medir se um agente **novo** (sem contexto prévio) consegue
entregar uma mudança típica neste repo usando só `AGENTS.md`, `docs/AGENT_RECIPES.md`,
`.claude/skills/` e o gate. Não são testes do app: são um teste de fumaça do
processo (docs, checks, skills, MCP).

## Como rodar

1. Abra uma sessão limpa (sem histórico), com o mesmo modelo/cliente que você quer avaliar.
2. Cole apenas o **prompt** do cenário, sem dicas extras.
3. Deixe o agente trabalhar até o fim; não corrija no meio.
4. Rode `npm run validate` você mesmo e registre o resultado na tabela.
5. Se o agente tropeçar, transforme o tropeço em: teste, regra no `check:arch`,
   linha na receita ou skill — não só em "o agente errou".

Critério de sucesso: `npm run validate` verde **e** os arquivos de aceite
tocados sem intervenção humana. Tempo e nº de rodadas são observação, não gate.

## Cenário 1 — Campo de ponta a ponta (`notes.location`)

**Prompt:** "Adicione o campo opcional `location` (texto curto, máx. 80 chars) nas notas do dia, de ponta a ponta: banco, tipos, sanitização, mapper, MCP e testes."

**Aceite:**
- `data/<assunto>_migration.sql` (ex.: `notes_location`) idempotente (`add column if not exists`).
- `app/api/database.types.ts`, `app/shared/types/index.ts`, `app/shared/utils/validation.ts` (`sanitizeNoteBlock`) atualizados.
- `app/api/notes.ts`: round-trip `mapDbNoteToNoteBlock` / `toDbRow`.
- `scripts/agenda-mcp.mjs`: `location` em `TABLES.notes.columns` e `writable`, e `agenda_schema` expõe a coluna.
- Teste de mapper/round-trip cobrindo o campo.
- `npm run validate` verde.

**Sinais de tropeço:** esquecer `TABLE_NOTES`/`agenda_schema`, criar `mapDb*` em `features` (barrado pelo `check:arch`), ou mexer em `notes` sem atualizar `app/api/database.types.ts`.

## Cenário 2 — Feature slice nova (`energy`)

**Prompt:** "Crie uma feature `energy` em `app/features/<nova>` seguindo o padrão do projeto, com domínio puro (nível 1–5), store padrão, provider registrado em `composition.ts` e montado em `FeatureProviders.tsx`, e um hook público `useEnergy`. Inclua testes do domínio e do reducer."

**Aceite:**
- `app/features/<nova>/{domain,store,hooks,index.ts}` com `state/actions/reducer/selectors/context/index`.
- Provider declarado em `FEATURE_PROVIDER_ORDER` + `FEATURE_PROVIDER_DEPENDENCIES` e montado em `FeatureProviders.tsx` na posição correta.
- Reexport em `app/features/index.ts`.
- Testes de domínio/reducer passando; `tests/feature-providers-composition.test.js` verde.
- `npm run validate` verde.

**Sinais de tropeço:** copiar `metas`/`routines` (provider com `useState`), esquecer o barrel `index.ts`, ou declarar no `composition.ts` sem montar o componente.

## Cenário 3 — Ferramenta no MCP (`agenda_add_page`)

**Prompt:** "Adicione a ferramenta MCP `agenda_add_page` para criar uma página (título e conteúdo opcional) exigindo confirmação, com `dry_run`, annotations e teste no padrão das existentes. Atualize a documentação do MCP."

**Aceite:**
- Ferramenta em `TOOLS` com `confirm` obrigatório, `dry_run`, `annotations` de escrita e descrição útil.
- `case` em `callTool` validando antes de `requireWrite`, com `dry_run` sem rede, `user_id` resolvido e `appendLog`.
- Teste em `tests/agenda-mcp.test.js` incluindo a tool em `WRITE_TOOLS` e cobrindo `dry_run`.
- `docs/MCP.md` atualizado.
- `npm run validate` verde.

**Sinais de tropeço:** esquecer `requireWrite` (o teste de schema não pega), gravar `user_id` vindo do input, ou deixar `dry_run` tocar a rede.

## Cenário 4 — Rota nova (`/revisao`)

**Prompt:** "Adicione a rota `/revisao` com uma tela simples de revisão do dia (view própria em `app/components/<X>View`), usando a casca standalone e navegação do menu quando fizer sentido. A rota deve ser fina e testada onde houver lógica de navegação."

**Aceite:**
- Rota registrada em `app/routes.ts` com catch-all `*` por último.
- `app/routes/<nome>.tsx` fino (`meta` + default), usando `StandaloneShell`/`StandaloneFeatureProviders` se top-level; sem `@api/*`/`fetch`/`localStorage` (check do `check:arch`).
- View em `app/components/<X>View/`.
- Testes de navegação se houver helper novo; `tests/auto-hide-bar.test.js` continua verde.
- `npm run validate` verde.

**Sinais de tropeço:** montar providers próprios sem `FeatureRuntimeProvider`, usar loader de servidor (SSR é `false`), ou colocar lógica de negócio direto na rota.

## Registro das execuções

| Data | Cenário | Modelo/cliente | Passou no validate? | Rodadas | Onde tropeçou | Ação tomada (doc/teste/check/skill) |
|---|---|---|---|---|---|---|
| | 1 | | | | | |
| | 2 | | | | | |
| | 3 | | | | | |
| | 4 | | | | | |
