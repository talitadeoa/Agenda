# Passo 1 — matar o piscar restante na troca de dia (desktop)

> **Status: concluído** (registro histórico). O cache por data existe em
> `app/features/notes/store/context.tsx` (`notesCacheRef`) e o card mostra
> "Carregando…" em `app/components/CalendarView/CalendarSidebarCards.tsx`.
> Mantido como referência do raciocínio original; não é mais uma tarefa.

## Contexto
Já corrigimos (commits `41d6d93`, `56209d6`, `c396079`):
- onboarding de boas-vindas é 1 fetch por sessão (não mais por dia);
- `useWeekNotes`/`useLunarNotes` não sobrescrevem mais a coluna do dia com lista vazia durante o load.

**O que ainda pisca:** o card "Notas" do dia no modo mensal e o card inferior no modo semanal — ambos leem `notes` direto do `NotesProvider`.

## Causa
`app/features/notes/store/context.tsx` (~linha 195): o efeito de load faz
`setLoaded(false)` e `setNotesState([])` **antes** do fetch. Durante ~1 RTT a UI
mostra "Nenhuma nota para este dia" (`CalendarSidebarCards.tsx`), depois as notas
aparecem.

## Objetivo
Trocar de dia sem lista vazia no meio: cache por data (`date -> NoteBlock[]`) no
store; manter o render anterior enquanto o dia novo carrega.

## Pontos de atenção (todos no `context.tsx`)
1. **`notesRef`**: `updateNote`/`addNote`/`removeNote`/`indentNote`/`addChildNote`
   leem `notesRef.current` e escrevem usando `date`. Se o usuário agir durante o
   load, a escrita vai para o dia novo com dados do dia antigo (e o rollback
   `setNotesState(previousNotes)` restaura o dia errado). Mitigar: guardar por
   data no ref ou bloquear quando `isLoaded === false` para a data.
2. **`CelebrationProvider`** (`app/features/celebration/store/context.tsx`):
   depende de `notes` mudar para resetar `prevDayCompleteRef`. Manter o dia
   anterior renderizado pode celebrar com a data nova. Cobrir com teste.
3. **`useLocalFallbackSync(STORAGE_KEYS.NOTES_PREFIX + date, ...)`**: durante a
   janela grava as notas do dia anterior sob a chave do dia novo (só quando
   deslogado).

## Abordagem sugerida
- Cache em `useRef<Map<string, NoteBlock[]>>` (não precisa causar render).
- No load: se há cache para `date`, `setNotesState(cache)` + `setLoaded(true)` e
  reconciliar com o fetch; se não há, manter o estado atual e expor
  `isLoaded = false` para a UI.
- Passe `isLoaded` até `CalendarNotesCard` e renderize "Carregando…" em vez do
  empty state (`app/components/CalendarView/CalendarSidebarCards.tsx:~183`) —
  ganho imediato, ~5 linhas, zero risco. Faça isso primeiro.

## Regras
- TDD: teste falhando primeiro; cobrir o store
  em `tests/feature-stores.test.js` e a decisão pura num módulo de domínio.
- `pnpm run validate` verde antes de concluir.
- Commits pequenos: (a) label de loading no card, (b) cache por data + testes.
- Não mexer no que já está verde dos commits anteriores.
