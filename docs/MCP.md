# MCP "agenda"

Servidor [Model Context Protocol](https://modelcontextprotocol.io) que expõe os
**dados** da Agenda (Supabase) para agentes: Claude Code, OpenCode, pi, Cursor,
Muse etc. Ele não serve a aplicação: fala direto com a API REST do Supabase
usando a `service_role` key.

Há dois transportes com as mesmas tools/resources:

- **Local (stdio, sem porta)** — [`scripts/agenda-mcp.mjs`](../scripts/agenda-mcp.mjs).
- **Remoto (Vercel, Streamable HTTP + bearer token)** — função
  [`api/mcp.js`](../api/mcp.js) → [`scripts/agenda-mcp-http.mjs`](../scripts/agenda-mcp-http.mjs),
  para clientes na nuvem (Muse) que não enxergam sua máquina.

## Ferramentas

| Ferramenta | Uso |
|---|---|
| `agenda_context` | hoje, usuário resolvido, modo leitura e contagem por tabela |
| `agenda_schema` | colunas, `writable`, `searchable` e notas de domínio (opcional: uma tabela) |
| `agenda_day` / `agenda_today` | resumo do dia: notas em árvore (pais + subtarefas), humor e rotinas |
| `agenda_project` | projeto + tarefas do backlog + notas agendadas + progresso derivado |
| `agenda_stats` | estatísticas prontas por período: tarefas, rotinas, palavras, fases da lua e humor (preset/offset ou `start_date`/`end_date`) |
| `agenda_farol` | lê o farol do painel (`profiles.farol_prefs`) e as opções aceitas |
| `agenda_set_farol` | ajusta o farol do painel (`ritmo`, `amplitude`, `brilho`, `motivo`) para a Musa refletir produtividade/humor/contexto; campos parciais |
| `agenda_search_all` | busca textual em todas as tabelas buscáveis (limite por tabela) |
| `agenda_list` / `agenda_get` / `agenda_search` | leitura livre (`agenda_list` aceita `fields` para enxugar a saída) |
| `agenda_create` / `agenda_update` / `agenda_delete` | escrita genérica |
| `agenda_create_project` / `agenda_update_project` | criar/editar projeto por id ou `project_name` (inclui `image_url`, `color`, `archived`, `order`) |
| `agenda_set_project_image` | define ou remove a foto de capa (`projects.image_url`; link http(s) ou vazio) |
| `agenda_schedule_project_task` | define/muda/remove a data de uma tarefa do backlog (`task_id` ou `project_name`/`project_id` + `text`; `date` YYYY-MM-DD, vazio/null limpa): mantém a note agendada ligada por `source_id = backlog.id`, move as subtarefas junto, reaproveita nota órfã do mesmo projeto/texto e remove duplicatas antigas |
| `agenda_add_task` / `agenda_toggle_task` | atalhos para `notes` (`toggle` grava `completed_at`) |

Regras: toda escrita exige `confirm: true` — ou `dry_run: true` (com `confirm: false`)
para receber o preview do que seria gravado sem tocar no banco; o `user_id` é
resolvido pelo servidor (ou vindo de `AGENDA_USER_ID`); "hoje" segue
`America/Sao_Paulo`; escritas vão para `~/.local/share/agenda/agenda-mcp.log`.
As ferramentas declaram `annotations` (`readOnlyHint` em leitura; `destructiveHint`
em `agenda_delete`).

## Resources

O servidor também expõe resources MCP com o estado atual do repo/schema:

| URI | Conteúdo |
|---|---|
| `agenda://schema` | schema das tabelas (JSON) |
| `agenda://docs/agents` | `AGENTS.md` |
| `agenda://docs/agent-recipes` | `docs/AGENT_RECIPES.md` |
| `agenda://docs/architecture` | `docs/ARCHITECTURE.md` |
| `agenda://docs/design` | `docs/DESIGN.md` |
| `agenda://docs/mcp` | `docs/MCP.md` |

## Setup em outra máquina

1. Clone o repo e instale as dependências (o SDK do MCP vem em `devDependencies`):

   ```bash
   git clone https://github.com/<seu-usuario>/agenda.git
   cd agenda
   pnpm install --frozen-lockfile
   ```

2. Crie o `.env` a partir do exemplo e preencha os valores reais:

   ```bash
   cp config/env/.env.example .env
   ```

   Obrigatório para o MCP:

   ```
   SUPABASE_URL=https://<projeto>.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=<service_role>   # Supabase > Project Settings > API
   ```

   Opcionais:

   ```
   AGENDA_USER_ID=<uuid>     # quando a base tem mais de um usuário
   AGENDA_READ_ONLY=true     # bloqueia qualquer escrita
   AGENDA_TZ=America/Sao_Paulo
   AGENDA_LOG_FILE=~/.local/share/agenda/agenda-mcp.log
   ```

   O `.env` é gitignored. **Nunca** commite a `service_role` (ela bypassa RLS).

3. Smoke test de leitura:

   ```bash
   pnpm run mcp:check   # = node scripts/agenda-mcp.mjs --check
   ```

   Saída esperada: JSON com `"configurado": true`, a data de hoje e a contagem
   das tabelas. Se aparecer `Config ausente`, o `.env` está incompleto.

4. Gere o `.mcp.json` local com caminho absoluto:

   ```bash
   pnpm run mcp:install          # cria/atualiza a entrada "agenda"
   pnpm run mcp:install -- --force   # reescreve se já existir
   ```

   O `.mcp.json` não é versionado (é por máquina), mas `.mcp.json.example` é:
   use-o como referência. O instalador preserva outros servidores que já estejam
   no arquivo e grava o caminho absoluto do script, então funciona tanto como
   config de **projeto** quanto de **usuário**. O formato gerado é idêntico a:

   ```json
   {
     "mcpServers": {
       "agenda": {
         "command": "node",
         "args": ["/caminho/absoluto/para/agenda/scripts/agenda-mcp.mjs"]
       }
     }
   }
   ```

   - **Claude Code**: o `.mcp.json` gerado na raiz já é lido como config de
     projeto (sem reabrir o app: `/mcp` recarrega).
   - **pi**: `pi mcp add agenda --cwd '~/agenda' -- node scripts/agenda-mcp.mjs`
     (o `--cwd` do `pi mcp add` grava o diretório de trabalho no `mcp.json`;
     adicione `-l` para gravar em `.pi/mcp.json` do projeto).
   - **OpenCode**: `"type": "local"`, `"command": ["node", "scripts/agenda-mcp.mjs"]`.

   Se o seu cliente não aceitar caminho absoluto, use o formato relativo com
   `cwd` — o `.env` é achado pelo caminho do script (o `PROJECT_ROOT` do
   `dotenv`), então o `cwd` não influencia a leitura das chaves:

   ```json
   {
     "mcpServers": {
       "agenda": {
         "command": "node",
         "args": ["scripts/agenda-mcp.mjs"],
         "cwd": "/caminho/absoluto/para/agenda"
       }
     }
   }
   ```

## Remoto na Vercel (Streamable HTTP + bearer token)

Para clientes que rodam na nuvem e não enxergam sua máquina (ex.: Muse), o mesmo
servidor é exposto em `https://<seu-dominio>/mcp` (rewrite em `vercel.json` para
a função `api/mcp.js`; o caminho direto `/api/mcp` também funciona).

- Transporte: Streamable HTTP **stateless**
  (`WebStandardStreamableHTTPServerTransport` com `enableJsonResponse: true`),
  um servidor/transporte novo por POST; GET/DELETE retornam 405. Implementação
  em `scripts/agenda-mcp-http.mjs#handleMcpRequest`.
- Auth: header `Authorization: Bearer <MCP_AUTH_TOKEN>` (também aceita
  `X-API-Key: <MCP_AUTH_TOKEN>`), comparação em tempo constante. Sem
  `MCP_AUTH_TOKEN` configurado, tudo retorna 503 (falha fechada); token
  ausente/errado retorna 401 com `WWW-Authenticate: Bearer`.
- As tools, o schema e os resources são os mesmos do stdio (os docs vão no bundle
  via `functions.includeFiles` em `vercel.json`). Em serverless, o log de
  escritas vai para o console (logs da Vercel) em vez de arquivo local.
- `vercel.json` usa `framework: null` e `outputDirectory: build/client`: o preset
  React Router da Vercel gera `.vercel/output` e ignora a pasta `api/` da raiz,
  então o projeto roda como SPA estática + `api/mcp.js` compilada como função
  Node pela própria Vercel (com rewrite de SPA para `/index.html`).

### Configurar na Vercel

Em Project Settings → Environment Variables (Production e Preview):

```
SUPABASE_URL=https://<projeto>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<service_role>
MCP_AUTH_TOKEN=<openssl rand -hex 32>
AGENDA_USER_ID=<uuid>          # recomendado (evita ambiguidade de usuário)
AGENDA_READ_ONLY=true          # opcional: bloqueia qualquer escrita
AGENDA_TZ=America/Sao_Paulo    # opcional
```

`MCP_AUTH_TOKEN`: gere com `openssl rand -hex 32`; trate como senha (nunca no
repo; se vazar, troque na Vercel). A `service_role` fica só no servidor da
Vercel — o `vite.config.ts` continua sem expô-la no bundle do browser.
O deploy é o mesmo workflow (`push` em `main` → `vercel build/deploy`).

O `pnpm-workspace.yaml` fixa `nodeLinker: hoisted`: o tracer da Vercel não copia
os symlinks do layout isolado do pnpm para a função `api/mcp.js`, e a função
cai em `FUNCTION_INVOCATION_FAILED` (HTTP 500 genérico) já no cold start.
Mantenha o layout hoisted ao mexer na instalação/dependências.

### Conectar a Muse

A Muse não alcança `localhost`; use a URL pública. Em um chat, peça para criar o
custom connector (ou Settings → Connectors → Add custom connector):

```
Create a Custom Connector for a new remote MCP server, then connect to it:
- Name: agenda
- Transport: remote streamable HTTP
- URL: https://<seu-dominio>/mcp
- Auth: API key / header Authorization: Bearer <MCP_AUTH_TOKEN>
```

Guarde o token no cofre de credenciais da Muse (Secure Credentials Store), nunca
no texto do chat. Se a Muse exigir OAuth (tela de sign in) em vez de
header/API key, esse endpoint bearer não conecta — seria preciso adicionar a
camada OAuth.

### Testar localmente

```bash
MCP_AUTH_TOKEN=dev-token pnpm run mcp:http
# em outro terminal:
curl -sS -X POST http://localhost:8787/mcp \
  -H 'Authorization: Bearer dev-token' \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"curl","version":"1"}}}'
```

Sem `MCP_AUTH_TOKEN` o handler responde 503 (falha fechada). `pnpm run mcp:http`
também lê o `.env` para as chaves do Supabase quando as tools forem chamadas.

## Migração

- Copiar o `.env` de outra máquina: sim, é o único arquivo necessário.
- Trocar de cliente: a entrada é a mesma, muda só o formato do arquivo de config.
- O SDK do MCP é `devDependency`: instale com `pnpm install --frozen-lockfile` (**sem** `--prod`).
  Num ambiente só de produção o servidor não sobe, porque o SDK não é instalado.
  Na Vercel o build instala devDependencies antes de empacotar a função.

## Testes

`tests/agenda-mcp.test.js` cobre as invariantes sem tocar a rede: colunas
gravávies dentro das legíveis, `user_id` nunca gravável, filtros/limites da
query, `confirm` obrigatório nas ferramentas de escrita, annotations, schema,
árvore de notas, progresso de projeto, `dry_run` sem rede e resources.
`tests/agenda-mcp-http.test.js` cobre o endpoint remoto: bearer token
(ausente/errado/certo, `X-API-Key`), falha fechada sem `MCP_AUTH_TOKEN`, 405 em
métodos não-POST, `initialize` e `tools/list` sobre Streamable HTTP.
