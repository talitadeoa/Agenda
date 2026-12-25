<div align="center">

# Agenda

**Um caderno que também é agenda.** Notas por dia, rotinas que voltam sozinhas, pendências, páginas e time blocking — funcionando offline e sincronizando no Supabase.

React 19 · React Router 7 · Supabase · Tailwind 4 · Capacitor · Vercel

</div>

![Visão do dia](docs/assets/screenshots/desktop-dia.jpg)

## O que tem dentro

| | |
|---|---|
| **Dia** | Notas e tarefas do dia, com checkboxes, subtarefas, horários e humor do dia. |
| **Semana** | Duas leituras: lista por dia ou grade de **Time blocking** (blocos com início/fim, "Sem horário" e precisão de 15 min). |
| **Rotinas** | Recorrência por dia útil, semanal, quinzenal, mensal ou por **fase da lua**, com horário próprio por dia da semana. |
| **Pendências** | Ideias e pendências com subtarefas, arrastáveis e promovíveis para o dia. |
| **Páginas** | Editor livre com busca e fixação. |
| **Estatísticas** | Heatmap de atividade, tarefas ao longo do tempo, humor e conclusão por dia da semana. |
| **Lunações** | Calendário lunar. |

<table>
  <tr>
    <td><img src="docs/assets/screenshots/desktop-semana.jpg" alt="Semana em lista"></td>
    <td><img src="docs/assets/screenshots/desktop-timeblocking.jpg" alt="Time blocking"></td>
  </tr>
  <tr>
    <td><img src="docs/assets/screenshots/desktop-estatisticas.jpg" alt="Estatísticas"></td>
    <td><img src="docs/assets/screenshots/desktop-pagina.jpg" alt="Páginas"></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/assets/screenshots/mobile-timeblocking.jpg" width="260" alt="Time blocking no mobile (tema claro Dracula)"></td>
    <td align="center"><img src="docs/assets/screenshots/mobile-dia.jpg" width="260" alt="Visão de dia no mobile (tema claro Dracula)"></td>
  </tr>
</table>

## Como rodar

Requer **pnpm 12** (versão fixada em `packageManager` no `package.json`).

```bash
pnpm install --frozen-lockfile        # o SDK do MCP é devDependency: não use --prod
cp config/env/.env.example .env       # preencha SUPABASE_URL e SUPABASE_ANON_KEY
pnpm run dev                          # http://localhost:5173
```

Sem credenciais o app roda em modo local (localStorage) — dá para explorar a interface toda antes de configurar o Supabase.

```bash
pnpm run validate   # arquitetura + docs + tipos + css + build + testes
pnpm test           # unidade e contrato (node:test + tsx)
pnpm run docs:lint  # links e caminhos citados na documentação
pnpm run check:arch # fronteiras entre camadas (ADRs)
```

## Arquitetura

Organização por feature, com camadas explícitas e regras verificadas no CI
(`scripts/check-arch.mjs`):

```
app/
  core/       # config de ambiente, auth, realtime
  features/   # notes, routines, pendências, pages, calendar, settings...
  components/ # UI compartilhada
  routes/     # rotas React Router (loaders/actions + views)
  styles/     # tokens, temas e CSS por área
data/         # schema e migrações SQL (sem dados)
docs/         # arquitetura, ADRs, design system, segurança, runbooks
scripts/      # ferramentas de dev, auditoria de CSS e servidor MCP
tests/        # testes por comportamento
```

Detalhes em [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md),
[docs/adrs/](docs/adrs/) e [docs/DESIGN.md](docs/DESIGN.md).

## Segurança

- Sessão e dados protegidos por Row Level Security (`auth.uid() = user_id`).
- Headers de segurança (CSP, HSTS, X-Frame-Options) em `vercel.json`.
- Nenhum segredo versionado; varredura automática de histórico com Gitleaks no CI.
- Política e runbooks em [docs/SECURITY.md](docs/SECURITY.md),
  [docs/SECRETS.md](docs/SECRETS.md) e
  [docs/INCIDENT_RESPONSE.md](docs/INCIDENT_RESPONSE.md).

## MCP (opcional, para agentes)

Há um servidor MCP local que expõe os dados da Agenda para agentes (Claude Code,
OpenCode, pi). Ele usa `SUPABASE_SERVICE_ROLE_KEY` do `.env` local — nunca
versionado — e toda escrita exige `confirm: true`.

```bash
pnpm run mcp:check   # smoke test de leitura
pnpm run mcp         # sobe o servidor em stdio
```

Setup completo em [docs/MCP.md](docs/MCP.md) (o `.mcp.json` é gitignored).

## Deploy

Push em `main`/`master` roda CI (arquitetura, docs, tipos, testes, build) e
publica na Vercel via GitHub Actions. Um push em PR gera preview.

## Identidade visual

A capa de compartilhamento (`public/og-image.png`, 1200x630) é gerada a partir
do tema do próprio app — sem banco de imagem:

```bash
node scripts/generate-og-image.mjs   # usa Chrome/Chromium/Brave headless
```

## Licença

[PolyForm Noncommercial 1.0.0](LICENSE) © 2026 Talita Araújo.

Permitido qualquer uso não comercial (pessoal, estudo, pesquisa e organizações
sem fins lucrativos). Proibido comercializar, usar em empresas ou oferecer o
software como serviço sem autorização por escrito da autora.
