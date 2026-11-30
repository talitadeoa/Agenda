# ADR-004: UI Foundation Strategy

- Status: Accepted
- Date: 2026-02-21

## Context
Era necessario criar base de UI reutilizavel sem bloquear evolucao de componentes legados mais acoplados.

## Decision
Adotar estrategia incremental de UI base:
- primitives compartilhadas em `app/shared/ui` (Button, Input, Textarea, Dialog, ConfirmDialog, SwipeToDeleteRow)
- componentes de dominio e alto acoplamento permanecem em `app/components`
- migracao gradual, sem reescrita total em big-bang

## Consequences
- Reuso consistente entre desktop e mobile
- Reducao de duplicacao visual/comportamental
- Menor risco de regressao ao evoluir componentes acoplados por etapas
