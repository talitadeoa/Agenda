# Indice de documentacao

Este indice lista somente documentos ativos na `main/master`.

## Comeco rapido

1. Ler [ARCHITECTURE.md](./ARCHITECTURE.md)
2. Ler [SECURITY.md](./SECURITY.md)
3. Rodar `npm install && npm run dev`

## Documentacao por area

### Arquitetura

| Documento | Proposito |
|---|---|
| [ARCHITECTURE.md](./ARCHITECTURE.md) | Arquitetura atual e fronteiras de camadas |
| [adrs/README.md](./adrs/README.md) | Indice de ADRs arquiteturais |

### Design e UI

| Documento | Proposito |
|---|---|
| [DESIGN.md](./DESIGN.md) | Design system: tokens, temas, superficies, componentes e guardrails de UI |
| [adrs/ADR-004-ui-foundation-strategy.md](./adrs/ADR-004-ui-foundation-strategy.md) | Estrategia de UI base (primitives + migracao incremental) |
| [CSS_AUDIT_BASELINE.json](./CSS_AUDIT_BASELINE.json) | Snapshot do auditor de CSS |

### Seguranca e operacao

| Documento | Proposito |
|---|---|
| [SECURITY.md](./SECURITY.md) | Politicas de seguranca e controles |
| [SECURITY_RLS_SETUP.md](./SECURITY_RLS_SETUP.md) | Guia de execucao/verificacao de RLS |
| [INCIDENT_RESPONSE.md](./INCIDENT_RESPONSE.md) | Runbook de resposta a incidente |
| [COMMANDS.md](./COMMANDS.md) | Referencia de comandos de desenvolvimento e verificacao |
| [MCP.md](./MCP.md) | Servidor MCP `agenda` (dados via Supabase) e setup em outra maquina |

### Produto e roadmap

| Documento | Proposito |
|---|---|
| [MOBILE_PLAN.md](./MOBILE_PLAN.md) | Plano tecnico de melhorias mobile |
| [plans/2026-02-26-css-tailwind-refactor-plan.md](./plans/2026-02-26-css-tailwind-refactor-plan.md) | Plano de refatoracao CSS + Tailwind |
| [plans/2026-11-27-time-blocking-design.md](./plans/2026-11-27-time-blocking-design.md) | Time Blocking: segunda visualizacao da semana (dados, interacao e UI) |
| [plans/2026-11-28-rotinas-duplicadas.md](./plans/2026-11-28-rotinas-duplicadas.md) | Rotinas duplicando tarefas no mesmo dia (corrigido) |
| [plans/2026-11-30-rotinas-horario-por-dia.md](./plans/2026-11-30-rotinas-horario-por-dia.md) | Horário diferente por dia da semana na mesma rotina |

## Regra de manutencao

- Atualizar ou remover documentos no mesmo PR que muda o comportamento.
- Evitar links para arquivos removidos na `main/master`.
