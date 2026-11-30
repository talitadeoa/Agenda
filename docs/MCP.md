# MCP "agenda"

Servidor [Model Context Protocol](https://modelcontextprotocol.io) local que expõe os
**dados** da Agenda (Supabase) para agentes: Claude Code, OpenCode, pi, Cursor etc.
Ele não serve a aplicação: fala direto com a API REST do Supabase usando a
`service_role` key do `.env` local.

Implementação: [`scripts/agenda-mcp.mjs`](../scripts/agenda-mcp.mjs) (stdio, sem porta).

## Ferramentas

| Ferramenta | Uso |
|---|---|
| `agenda_context` | hoje, usuário resolvido, modo leitura e contagem por tabela |
| `agenda_list` / `agenda_get` / `agenda_search` / `agenda_today` | leitura livre |
| `agenda_create` / `agenda_update` / `agenda_delete` | escrita genérica |
| `agenda_add_task` / `agenda_toggle_task` | atalhos para `notes` |

Regras: toda escrita exige `confirm: true`; o `user_id` é resolvido pelo servidor
(ou vindo de `AGENDA_USER_ID`); "hoje" segue `America/Sao_Paulo`; escritas vão
para `~/.local/share/agenda/agenda-mcp.log`.

## Setup em outra máquina

1. Clone o repo e instale as dependências (o SDK do MCP vem em `devDependencies`):

   ```bash
   git clone https://github.com/<seu-usuario>/agenda.git
   cd agenda
   npm ci
   ```

2. Crie o `.env` a partir do exemplo e preencha os valores reais:

   ```bash
   cp config/env/.env.example .env
   ```

   Obrigatório para o MCP:

   ```
   VITE_SUPABASE_URL=https://<projeto>.supabase.co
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
   npm run mcp:check   # = node scripts/agenda-mcp.mjs --check
   ```

   Saída esperada: JSON com `"configurado": true`, a data de hoje e a contagem
   das tabelas. Se aparecer `Config ausente`, o `.env` está incompleto.

4. Registre o servidor no cliente de sua preferência. O `.mcp.json` da raiz
   não é versionado (fica no `.gitignore`), mas o formato da entrada é este —
   ele só funciona quando o cliente abre o processo com o cwd nesta raiz (é o
   que o Claude Code faz com config de **projeto**). Para config de **usuário**
   (global), use `cwd` ou o caminho absoluto do script:

   ```json
   {
     "mcpServers": {
       "agenda": {
         "command": "node",
         "args": ["scripts/agenda-mcp.mjs"]
       }
     }
   }
   ```

   - **Claude Code**: copie a entrada acima para o `.mcp.json` da raiz (projeto)
     ou para o config de usuário (com `cwd` absoluto — veja abaixo).
   - **pi**: `pi mcp add agenda --cwd '~/agenda' -- node scripts/agenda-mcp.mjs`
     (o `--cwd` do `pi mcp add` grava o diretório de trabalho no `mcp.json`;
     adicione `-l` para gravar em `.pi/mcp.json` do projeto).
   - **OpenCode**: `"type": "local"`, `"command": ["node", "scripts/agenda-mcp.mjs"]`.

   O caminho em `args` é relativo: sem `cwd` (ou com o caminho absoluto do
   script) o cliente falha logo no `node`, antes de ler o `.env`.

   ```json
   {
     "mcpServers": {
       "agenda": {
         "command": "node",
         "args": ["~/agenda/scripts/agenda-mcp.mjs"],
         "cwd": "~/agenda"
       }
     }
   }
   ```

   O `.env` em si é achado pelo caminho do script (`dotenv` com
   `PROJECT_ROOT`), então cwd não influencia a leitura das chaves.

## Migração

- Copiar o `.env` de outra máquina: sim, é o único arquivo necessário.
- Trocar de cliente: a entrada é a mesma, muda só o formato do arquivo de config.
- O SDK do MCP é `devDependency`: instale com `npm ci` (**sem** `--omit=dev`).
  Num ambiente só de produção o servidor não sobe, porque o SDK não é instalado.

## Testes

`tests/agenda-mcp.test.js` cobre as invariantes sem tocar a rede: colunas
gravávies dentro das legíveis, `user_id` nunca gravável, filtros/limites da
query e `confirm` obrigatório nas ferramentas de escrita.
