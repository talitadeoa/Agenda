# Redesign da recorrência das Rotinas

Data: 2026-10-12
Status: aprovado (aguardando plano de implementação)

## Objetivo
Tornar **claro** escolher quando uma rotina se repete. Foco aprovado: clareza ao
escolher a recorrência (especialmente **semanal** e **mensal**, onde hoje não é
possível escolher os dias).

## Problema atual
- O tipo é escolhido num `<select>`; os campos mudam por tipo.
- **Semanal**: só existe "a cada N semanas" — **não dá pra escolher o dia**, e o
  `weekInterval` (N) **nem é aplicado** na avaliação (`shouldShowRoutine` usa só
  `diffDays % 7 === 0`). O dia fica ancorado no `startDate`.
- **Quinzenal**: nada configurável (`% 14`).
- **Mensal**: um único `monthlyDay` num campo numérico (1–31), sem picker e sem
  tratar meses curtos (ex.: dia 31).
- Diário já é claro (grade Dom..Sáb). Lunar tem seletor de fase.
- Bônus (bug): `sanitizeRoutine` (`app/shared/utils/validation.ts:147`) tem
  `ROUTINE_TYPES` **sem `"lunar"`**, então `moonPhase` é descartado e o tipo cai
  pra `"daily"` (isso hoje quebra o `typecheck`).

## Design aprovado

### 1. Segmented control de frequência
Substituir o `<select>` por um controle segmentado:
`Diário · Semanal · Quinzenal · Mensal · Lunar`.
(Quinzenal é **mantido** como opção; por baixo é Semanal com `weekInterval = 2`.)

### 2. Grades de dias por frequência
- **Diário**: grade Dom..Sáb multi-seleção (como hoje).
- **Semanal**: grade **Dom..Sáb** multi-seleção **+** "Repetir a cada [N] semana(s)".
- **Quinzenal**: grade **Dom..Sáb** multi-seleção (intervalo fixo = 2).
- **Mensal**: grade **1..31** multi-seleção **+** checkbox "Último dia do mês".
- **Lunar**: seletor de fase (como hoje).

### 3. Resumo em linguagem natural
Linha viva abaixo dos controles, atualizada conforme a seleção:
- *"Repete: toda semana · seg, qua"*
- *"a cada 2 semanas · seg"*
- *"todo mês · dia 5 e último dia"*
- *"todos os dias · seg a sex"*, *"a cada lua cheia"*.

## Modelo de dados
`Routine` (`app/shared/types/index.ts`):

| Campo | Uso |
|---|---|
| `type` | `daily \| weekly \| biweekly \| monthly \| lunar` (inalterado) |
| `days?: number[]` | **weekdays 0–6** — diário, semanal e quinzenal |
| `weekInterval?: number` | semanal (N); quinzenal = 2 |
| `monthDays?: number[]` | **novo** — dias do mês 1–31 (mensal) |
| `lastDayOfMonth?: boolean` | **novo** — "último dia do mês" (mensal) |
| `monthlyDay?: number` | legado (mensal) — migrar para `monthDays` |
| `moonPhase?: MoonPhase` | lunar |
| `startDate?: string` | âncora de início |

## Avaliação (`shouldShowRoutine`, `features/routines/store/context.tsx`)
- `daily`: weekday ∈ `days`.
- `weekly`: weekday ∈ `days` **e** `diffDays % (7 * weekInterval) === 0`
  (com `weekInterval` default 1). Corrige o bug atual do N ignorado.
- `biweekly`: weekday ∈ `days` e `diffDays % 14 === 0`.
- `monthly`: `monthDays.includes(getDate())` **ou**
  (`lastDayOfMonth` e é o último dia do mês). Fallback para `monthlyDay` legado.
- `lunar`: inalterado.

## Persistência e mapeadores
- `frequency_config` (JSON) ganha `monthDays` e `lastDayOfMonth`.
- `toRoutineFrequencyConfig` / `mapDbRoutineRow` (`app/api/routines.ts`) e
  `buildFrequencyConfig` / `normalizeRoutineForType` (`features/routines/store/context.tsx`)
  atualizados para os novos campos.
- `sanitizeRoutine` (`shared/utils/validation.ts`): incluir `"lunar"` em
  `ROUTINE_TYPES` **e** preservar `moonPhase`, `monthDays`, `lastDayOfMonth`.

## Retrocompatibilidade
- Rotinas **semanais** antigas não têm `days` → default = dia da semana do
  `startDate` (mantém o comportamento atual percebido).
- Rotinas **mensais** antigas têm `monthlyDay` → migrar para `monthDays: [monthlyDay]`.
- Campos novos são opcionais; `sanitizeRoutine` preenche defaults seguros.

## UI
- `app/components/RoutinesModal/RoutinesModal.tsx`: trocar o `<select>` pelo
  segmented control; adicionar a grade de 1..31 e o checkbox "último dia";
  adicionar o resumo em linguagem natural; o `buildConfig()` monta os novos campos.
- `app/styles/components.css` (+ `mobile.css`): estilos do segmented control e da
  grade de dias do mês (reusar o padrão de `.routine-day-btn`).

## Testes
- `shouldShowRoutine`: semanal (dias + N aplicado), quinzenal, mensal (multi-dia +
  último dia, mês curto), retrocompat (semanal sem `days`, mensal com `monthlyDay`).
- Round-trip dos mapeadores `toRoutineFrequencyConfig` / `mapDbRoutineRow`.
- `sanitizeRoutine` preservando `lunar`/`moonPhase`/novos campos.
- Atualizar `tests/*` de rotinas existentes se necessário.

## Fora de escopo
- Notificações/lembretes.
- Redesign visual amplo da tela (layout, espaçamento).
- Mudança na forma de **editar** (duplo clique / toque-e-segure continuam).
- Simplificação/remoção de tipos (Quinzenal é mantido).
