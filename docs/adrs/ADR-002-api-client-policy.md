# ADR-002: Official Policy for @api/client Access

- Status: Accepted
- Date: 2026-02-21

## Context
Era necessario resolver a ambiguidade entre documentacao, checker e codigo real sobre quem pode importar `@api/client`.

## Decision
Politica oficial: **Opcao A (somente API importa client)**.

Regra:
- `@api/client` e permitido apenas em `app/api/*`.
- `features`, `components`, `routes`, `shared` e `core` nao podem importar `@api/client`.
- `core/realtime` acessa realtime via funcoes publicas de `app/api/realtime.ts`.

Enforcement:
- `scripts/check-arch.mjs` bloqueia `@api/client` em `core` sem excecoes.

## Consequences
- Evita acesso indiscriminado ao cliente de infraestrutura
- Remove excecoes de policy e simplifica a governanca de camadas
- Reduz risco de drift entre codigo, doc e guardrail automatizado
