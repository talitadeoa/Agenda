# Indice de documentacao

Este indice lista os documentos ativos na `main/master` e o registro historico
de decisao (`plans/`), que nao deve ser tratado como estado atual do codigo.

## Comeco rapido

1. Ler [AGENTS.md](../AGENTS.md) (instrucoes para agentes; `CLAUDE.md` importa esse arquivo)
2. Ler [ARCHITECTURE.md](./ARCHITECTURE.md)
3. Ler [SECURITY.md](./SECURITY.md)
4. Rodar `pnpm install --frozen-lockfile && pnpm run dev`

## Documentacao por area

### Arquitetura

| Documento | Proposito |
|---|---|
| [ARCHITECTURE.md](./ARCHITECTURE.md) | Arquitetura atual e fronteiras de camadas |
| [REFACTORING_MAP.md](./REFACTORING_MAP.md) | Inventario de divida por fatia (o que foi limpo e o que falta) |
| [adrs/README.md](./adrs/README.md) | Indice de ADRs arquiteturais |
| [adrs/ADR-001-layer-boundaries.md](./adrs/ADR-001-layer-boundaries.md) | Fronteiras entre camadas |
| [adrs/ADR-002-api-client-policy.md](./adrs/ADR-002-api-client-policy.md) | Politica de acesso ao cliente Supabase |
| [adrs/ADR-003-feature-store-strategy.md](./adrs/ADR-003-feature-store-strategy.md) | Estrategia de store por feature |
| [adrs/ADR-004-ui-foundation-strategy.md](./adrs/ADR-004-ui-foundation-strategy.md) | Estrategia de UI base (primitives + migracao incremental) |
| [architecture-diagrams.html](./architecture-diagrams.html) | Diagramas visuais da arquitetura |

### Design e UI

| Documento | Proposito |
|---|---|
| [DESIGN.md](./DESIGN.md) | Design system: tokens, temas, superficies, componentes e guardrails de UI |
| [CSS_AUDIT_BASELINE.json](./CSS_AUDIT_BASELINE.json) | Snapshot do auditor de CSS |

### Seguranca e operacao

| Documento | Proposito |
|---|---|
| [SECURITY.md](./SECURITY.md) | Politicas de seguranca e controles |
| [SECRETS.md](./SECRETS.md) | Onde ficam os segredos e como rotacionar |
| [SECURITY_RLS_SETUP.md](./SECURITY_RLS_SETUP.md) | Guia de execucao/verificacao de RLS |
| [INCIDENT_RESPONSE.md](./INCIDENT_RESPONSE.md) | Runbook de resposta a incidente |
| [COMMANDS.md](./COMMANDS.md) | Referencia de comandos de desenvolvimento e verificacao |
| [MIGRATIONS_SUPABASE.md](./MIGRATIONS_SUPABASE.md) | Ordem e conteudo das migracoes SQL no Supabase |
| [MCP.md](./MCP.md) | Servidor MCP `agenda` local (stdio) e remoto (Vercel + bearer token), e setup em outra maquina |
| [AGENT_RECIPES.md](./AGENT_RECIPES.md) | Receitas de mudanca no codigo para agentes |
| [AGENT_EVALS.md](./AGENT_EVALS.md) | Tarefas-tipo para avaliar o setup de agentes (docs, checks, skills, MCP) |

### Produto e roadmap

| Documento | Proposito |
|---|---|
| [NEXT_STEPS.md](./NEXT_STEPS.md) | Fila priorizada: bugs, testes e ordem de ataque |
| [MOBILE_PLAN.md](./MOBILE_PLAN.md) | Plano tecnico de melhorias mobile |
| [NOTIFICATIONS_PLAN.md](./NOTIFICATIONS_PLAN.md) | Plano de notificacoes locais no mobile |
| [PROMPT-passo1-flash-notas.md](./PROMPT-passo1-flash-notas.md) | Roteiro de trabalho (historico) do passo 1 do cache de notas |
| [plans/](./plans/) | Planos e desenhos datados por feature (registro historico) |

## Regra de manutencao

- Atualizar ou remover documentos no mesmo PR que muda o comportamento.
- Evitar links para arquivos removidos na `main/master`.
