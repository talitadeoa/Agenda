# ADR-001: Layer Boundaries

- Status: Accepted
- Date: 2026-02-21

## Context
A arquitetura evoluiu para um modelo em camadas, mas precisava de fronteiras explicitas e automatizadas para evitar regressao estrutural.

## Decision
Adotar camadas com responsabilidades e dependencias controladas:
- `routes`: orquestracao e composicao de tela
- `layouts`: composicao visual macro por plataforma
- `features`: estado e logica de dominio por feature
- `core`: auth, env e realtime
- `api`: infraestrutura e mapeamentos de persistencia
- `shared`: codigo puro reutilizavel

Regras automatizadas via `scripts/check-arch.mjs`:
- `shared` nao importa `api/core/features/layouts`
- modulos de interface e dominio nao acessam infraestrutura de baixo nivel diretamente

## Consequences
- Menor acoplamento entre modulos
- Maior previsibilidade para refatoracoes
- Falhas arquiteturais detectadas cedo no pipeline local/CI
