# Notificações no mobile — plano

Objetivo: lembretes locais no app nativo (iOS/Android) para tarefas do dia,
rotinas e fases da lua — no estilo "app de verdade", sem backend.

## Decisão: local, não push

Usar **`@capacitor/local-notifications`** (v6, alinhado ao Capacitor 6.2.1 do
projeto). Motivos:

- não precisa de FCM/APNs, tabela de tokens nem função de envio;
- funciona offline e o agendamento é derivado dos dados que o app já tem;
- push só valeria se a notificação nascesse **fora do aparelho** (servidor,
  outro device) — não é o caso de uma agenda pessoal.

## O que já joga a favor

- Capacitor configurado: `config/build/capacitor.config.ts` (appId `com.Agenda.app`).
- `matchesRoutine(routine, date)` (`app/features/routines/domain/routineSchedule.ts`)
  é **puro** → dá pra derivar os próximos disparos e testar em node.
- Dados disponíveis: notas checkbox por data, rotinas (daily/weekly/biweekly/
  monthly/lunar), fases da lua (`app/api/lunar.ts`).
- `app/features/settings` já tem o padrão de preferências persistidas
  (`UI_STORAGE_KEY` + `resolveStoredUiSettings`) para os novos toggles.

## Desenho da feature

```
app/features/notifications/
  domain/
    types.ts                    # NotificationKind, PlannedNotification, NotificationSettings
    buildNotificationPlan.ts    # PURO: (routines, taskCountsByDate, lunarDates, settings, from) -> PlannedNotification[]
  services/
    localNotifications.ts       # wrapper do Capacitor (no-op quando !isNativePlatform)
  hooks/
    useNotificationScheduler.ts # reagenda no foreground e quando dados/settings mudam
  store/ (opcional)             # enabled, horário, tipos — persistido via settings
```

Regras de camada: `features` pode importar `api`/`core`/`shared` (o
`check-arch` permite). O wrapper do Capacitor fica isolado em `services/` para
o resto do app não conhecer o plugin.

## Contrato proposto (puro, testável)

```ts
type NotificationKind = "daily-tasks" | "routine" | "lunar";

interface PlannedNotification {
  id: string;          // estável: hash(kind + dateStr + routineId?)
  kind: NotificationKind;
  dateStr: string;     // YYYY-MM-DD
  time: string;        // HH:mm (horário local do device)
  title: string;
  body: string;
  routineId?: string;
}

interface NotificationSettings {
  enabled: boolean;
  windowDays: number;      // 7 ou 14 (janela rolante)
  dailyTasksTime: string;  // ex.: "20:00"
  routineTime: string;     // ex.: "08:00"
  lunarTime: string;       // ex.: "20:00"
  lunarEnabled: boolean;
}

function buildNotificationPlan(input: {
  from: Date;
  settings: NotificationSettings;
  routines: Routine[];
  taskCountByDate: Record<string, number>; // tarefas não concluídas
  lunarDatesByPhase: Record<string, string[]>; // ex.: { full: ["2026-03-03", ...] }
}): PlannedNotification[];
```

Sem I/O, sem `Date.now()`, sem Capacitor — recebe `from` e devolve a lista.
É o pedaço que os testes cobrem.

## Janela rolante (limite de plataforma)

iOS limita ~64 notificações pendentes; Android limita alarmes. Então **não**
agendar o ano inteiro: agendar só `settings.windowDays` (7–14).

- Reagendar quando: app volta ao foreground, rotinas/tarefas/settings mudam
  (debounced — já existe `useDebouncedCallback`).
- Evitar duplicata: ids estáveis + `LocalNotifications.getPending()` → cancelar
  o que não está mais no plano antes de agendar o novo (cancel-then-reschedule).
- Agendar `null`/ids antigos nunca: o plano é a fonte da verdade.

## Permissões e chaves nativas

- **iOS**: pedir permissão em runtime ao ativar nas settings
  (`requestPermissions`). Nenhuma chave obrigatória no `Info.plist` para local.
- **Android 13+**: `POST_NOTIFICATIONS` em runtime.
- **Android alarme exato** (se o horário tiver que ser cravado):
  `SCHEDULE_EXACT_ALARM`/`USE_EXACT_ALARM` no manifest; senão o SO pode
  atrasar o disparo.
- Pedir permissão **ao ativar em settings**, nunca no boot; tratar `denied`
  com dica para abrir as configurações do sistema.
- Rodar `pnpm exec cap sync` após adicionar o plugin.

## Casos de teste (node, sem jsdom)

`tests/notifications-plan.test.js`:
- rotina daily com `days: [1..5]` → gera notificação só nos dias úteis da janela
- rotina weekly/biweekly respeitando `weekIndex` (reusa `matchesRoutine`)
- rotina com horário por dia da semana → notifica no horário daquele dia
  (`routineScheduleOnDate`), caindo em `settings.routineTime` quando o dia não
  tem horário próprio nem padrão
- rotina lunar só quando a data está em `lunarDatesByPhase[phase]`
- `daily-tasks` só quando `taskCountByDate[date] > 0`
- `settings.enabled = false` → plano vazio
- janela respeitada (nada além de `from + windowDays`)
- ids estáveis: rodar duas vezes com a mesma entrada → mesmos ids (idempotência)

## Passos de implementação

- [ ] 1. `pnpm add @capacitor/local-notifications@^6` + `pnpm exec cap sync` (iOS/Android) — **requer aval** (mexe nos projetos nativos)
- [ ] 2. `domain/types.ts` + `domain/buildNotificationPlan.ts`
- [ ] 3. `tests/notifications-plan.test.js` (casos acima)
- [ ] 4. Toggles em `features/settings` (enabled, horário, tipos) persistidos
- [ ] 5. `services/localNotifications.ts` (wrapper + `Capacitor.isNativePlatform()` guard)
- [ ] 6. `hooks/useNotificationScheduler.ts` (foreground + mudanças, janela rolante, cancel-then-reschedule)
- [ ] 7. UI de ativação + fluxo de permissão com fallback de `denied`
- [ ] 8. (depois) lembrete de lua cheia reaproveitando `lunarDatesByPhase`

Gate em cada passo: `pnpm run validate`.

## Decisões em aberto

- Horário default dos lembretes (sugestão: tarefas 20:00, rotinas 08:00).
  Rotinas com horário (padrão ou por dia) usam o próprio horário do bloco.
- Fetch das tarefas do dia: usar o cache local (offline) e não bater na API
  só para contar.
- Notificação vs badge: começar só com notificação; badge exige contagem
  atualizada em background (mais complexo).
