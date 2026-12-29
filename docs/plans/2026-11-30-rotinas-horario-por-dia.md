# Rotinas com horário por dia da semana

<!-- docs-lint: allow-missing-paths: plano historico; cita arquivos de outro estado do repo. -->

Status: implementado. Complementa
[2026-11-27-time-blocking-design.md](./2026-11-27-time-blocking-design.md)
(horário do bloco da rotina) e
[2026-10-12-rotinas-recorrencia-redesign-design.md](./2026-10-12-rotinas-recorrencia-redesign-design.md)
(recorrência).

## 1. Problema

A rotina tinha **um** horário (`startTime`/`endTime`) para todos os dias em que
ocorre. Na prática o horário muda por dia: academia 06:00 na segunda e 19:00 na
quarta; inglês 08:00 na terça e 10:00 na quinta. Sem isso, o usuário precisava
quebrar a rotina em duas (uma por horário) — perdendo a identidade da rotina, as
subtarefas compartilhadas e a estatística única.

## 2. Decisão

- O horário único continua sendo o **padrão** da rotina.
- Um mapa opcional `weekdayTimes` (0 = domingo … 6 = sábado) sobrepõe o padrão
  **apenas naquele dia da semana**.
- Sem override, o dia usa o padrão. Sem padrão e sem override → dia "sem
  horário" (a ocorrência nasce na régua "Sem horário" do Time blocking).
- O mapa inteiro é opcional: rotinas antigas e backups antigos seguem idênticas.

Não foi criada tabela nem coluna nova: `weekdayTimes` viaja dentro do
`frequency_config` (JSON), do mesmo jeito que `startTime`/`endTime` já viajam.

```ts
interface RoutineWeekdayTime {
  startTime: string;   // "HH:MM"
  endTime?: string;    // "HH:MM"
}

interface Routine {
  // ...
  startTime?: string;      // horário padrão
  endTime?: string;        // término do padrão
  weekdayTimes?: Record<number, RoutineWeekdayTime>; // por dia da semana
}
```

## 3. Regras puras (`app/features/routines/domain/routineSchedule.ts`)

| Função | Papel |
|---|---|
| `weekdayOfDate(dateStr)` | Dia da semana de um `YYYY-MM-DD` (meio-dia local, sem DST). |
| `routineWeekdaySchedule(routine, weekday)` | Horário efetivo do dia: override → padrão → `null`. |
| `routineScheduleOnDate(routine, dateStr)` | Mesma regra a partir da data (usada por ocorrências e pela grade). |
| `hasRoutineWeekdayTimes(routine)` | A rotina tem algum dia com horário próprio? |
| `resolveRoutineScheduleTarget(routine, weekday)` | Onde gravar um ajuste vindo da grade: no dia (rotina por dia) ou no padrão (`null`). |
| `applyRoutineScheduleChange(routine, weekday, schedule)` | Patch a salvar: dia `n` → override; dia `null` → padrão; horário vazio no dia → remove o override. |

Normalização: `sanitizeRoutine` (e o mapper do banco) aceitam somente dias 0..6,
exigem `startTime` válido e descartam término anterior/igual ao início (o dia
fica com a duração padrão de 30 min). Um mapa sem nenhum dia válido desaparece.

## 4. Onde o horário do dia é aplicado

- `buildRoutineNotes(routine, date)` — a ocorrência do dia nasce no horário
  daquele dia da semana.
- `buildRoutineTimeBlockPreviews` — a "prévia" de cada dia da grade usa o
  horário do dia (antes, toda a semana repetia o horário único).
- `applyRoutineScheduleToOccurrences` — ocorrências já materializadas passam a
  ser lidas com o horário do dia, sem reescrever as notas.
- `syncRoutineTemplateNotes` — compara o template **daquele dia** com a
  ocorrência, então reconciliar não empurra o horário padrão para o dia.

## 5. Time blocking

`onScheduleRoutine(routineId, { startTime, endTime, date })`: a grade sempre
informa o dia do bloco (arrastar/redimensionar, régua "Sem horário" e diálogo de
edição). O controlador resolve o alvo:

- rotina com horários por dia → grava no dia da semana do bloco;
- rotina com horário único → grava no padrão, como antes.

Mover o bloco na horizontal dentro da grade passa a valer como "ajustar aquele
dia". Para mudar o horário de todos os dias, o menu de rotinas é o caminho
(horário padrão).

## 6. UI

`RoutineEditor` ganhou o botão **Horário por dia** (só em rotinas com dias):

- Ligado sem horário padrão: a lista de dias aparece vazia (nada persistido até
  o primeiro horário ser preenchido).
- Ligado com horário padrão: cada dia da recorrência nasce herdando o padrão
  (início + término), então ligar o modo não move nada de lugar.
- Cada dia tem início, término e **Limpar** (remove o override, volta ao padrão).
- Desligar o modo remove todos os overrides.
- O chip da linha mostra `horário por dia` quando há overrides; o detalhe fica
  no editor.
- No diálogo do Time blocking o editor de rotina esconde a seção de horário
  (`showSchedule={false}`), porque o horário vem do slot clicado.

## 7. Backup CSV

Nova coluna `routineWeekdayTimes` (JSON: `{"3":{"startTime":"19:00"}}`). Backups
antigos, sem a coluna, importam sem horário por dia — nada muda.

## 8. Testes

- `tests/routines-weekday-times.test.js` — sanitização, resolução por data,
  alvo do ajuste, persistência (`frequency_config`, store local, DB),
  ocorrência, grade, chip e CSV.
- Contrato de UI (editor, dia na chamada da grade, controlador, CSS) foi
  unificado em `tests/routines-weekday-times.test.js`; o antigo
  `tests/routines-weekday-times-ui.test.js` foi removido.
