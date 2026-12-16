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
   npm run mcp:check   # = node scripts/agenda-mcp.mjs --check
   ```

   Saída esperada: JSON com `"configurado": true`, a data de hoje e a contagem
   das tabelas. Se aparecer `Config ausente`, o `.env` está incompleto.

4. Gere o `.mcp.json` local com caminho absoluto:

   ```bash
   npm run mcp:install          # cria/atualiza a entrada "agenda"
   npm run mcp:install -- --force   # reescreve se já existir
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

## Migração

- Copiar o `.env` de outra máquina: sim, é o único arquivo necessário.
- Trocar de cliente: a entrada é a mesma, muda só o formato do arquivo de config.
- O SDK do MCP é `devDependency`: instale com `npm ci` (**sem** `--omit=dev`).
  Num ambiente só de produção o servidor não sobe, porque o SDK não é instalado.

## Testes

`tests/agenda-mcp.test.js` cobre as invariantes sem tocar a rede: colunas
gravávies dentro das legíveis, `user_id` nunca gravável, filtros/limites da
query e `confirm` obrigatório nas ferramentas de escrita.
