# Subtarefas v2 Implementation Plan

<!-- docs-lint: allow-missing-paths: plano historico; cita arquivos de outro estado do repo. -->

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tornar as subtarefas das notas colapsáveis e criáveis nos dois ambientes (desktop e mobile), tirando a cascata automática de conclusão e o atalho `[]`.

**Architecture:** A lógica vai para funções puras em `app/features/notes/domain/subtasks.ts` (testáveis com `node:test`) e para o store de notes (`state/actions/reducer/selectors`) + `NotesProvider`. A UI (`NoteBlockComponent`, `AgendaNotesContent`) fica fina, só ligando os handlers; a visibilidade dos botões usa CSS (`:focus-within`). Sem mudança de schema (o `parent_id` já existe).

**Tech Stack:** React 19 + React Router 7, TypeScript, Tailwind v4 + CSS próprio, `node:test` via `tsx`.

**Design de referência:** `agenda/docs/plans/2026-11-01-subtarefas-v2-design.md`

**Comandos:**
- Testes (tudo): `npm test`
- Teste de um arquivo: `NODE_ENV=test tsx --test tests/notes-subtasks.test.js`
- Typecheck: `npm run typecheck`
- Validação completa: `npm run validate`

---

### Task 1: Domínio — inserir filho e concluir sem cascata

**Files:**
- Modify: `app/features/notes/domain/subtasks.ts`
- Test: `tests/notes-subtasks.test.js`

- [ ] **Step 1: Escrever os testes que falham**

Em `tests/notes-subtasks.test.js`, troque o import de `areAllChildrenCompleted` e ajuste os testes:

```js
import {
  applyCompletion,
  collectDescendantIds,
  groupNotesByParent,
  resolveChildInsertIndex,
  resolveIndentParent,
} from "../app/features/notes/domain/subtasks.ts";
```

Remova o teste `"areAllChildrenCompleted accounts for..."` e adicione:

```js
test("resolveChildInsertIndex inserts right after the last existing child", () => {
  const contiguous = [
    note({ id: "parent" }),
    note({ id: "c1", parentId: "parent" }),
    note({ id: "c2", parentId: "parent" }),
    note({ id: "other" }),
  ];
  assert.equal(resolveChildInsertIndex(contiguous, "parent"), 3);
  assert.equal(resolveChildInsertIndex(contiguous, "other"), 4);
  assert.equal(resolveChildInsertIndex(contiguous, "missing"), null);

  // Non-contiguous children (legacy data from the Tab flow) still resolve to the last one.
  const scattered = [
    note({ id: "parent" }),
    note({ id: "other" }),
    note({ id: "c1", parentId: "parent" }),
  ];
  assert.equal(resolveChildInsertIndex(scattered, "parent"), 3);
});

test("applyCompletion changes only the target note and never the parent", () => {
  const notes = [
    note({ id: "parent" }),
    note({ id: "c1", parentId: "parent", completed: false }),
    note({ id: "c2", parentId: "parent", completed: false }),
  ];

  const next = applyCompletion(notes, "c1", true);

  assert.equal(next.find((n) => n.id === "c1").completed, true);
  assert.equal(next.find((n) => n.id === "c2").completed, false);
  assert.equal(next.find((n) => n.id === "parent").completed, false);
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `NODE_ENV=test tsx --test tests/notes-subtasks.test.js`
Expected: FAIL — `applyCompletion`/`resolveChildInsertIndex` não exportados.

- [ ] **Step 3: Implementar no domínio**

Em `app/features/notes/domain/subtasks.ts`, **remova** `areAllChildrenCompleted` e adicione:

```ts
/**
 * Index where a new child of `parentId` must be inserted: right after the last
 * note that already points to `parentId`, or right after the parent when it has
 * none. The parent keeps its position. Returns null when the parent is absent.
 */
export function resolveChildInsertIndex(
  notes: NoteBlock[],
  parentId: string,
): number | null {
  const parentIndex = notes.findIndex((note) => note.id === parentId);
  if (parentIndex < 0) return null;

  let lastChildIndex = parentIndex;
  for (let i = 0; i < notes.length; i++) {
    if (notes[i].parentId === parentId) lastChildIndex = i;
  }
  return lastChildIndex + 1;
}

/**
 * Applies a completion change to a single note. Never touches the parent — the
 * parent only changes when the user toggles it directly.
 */
export function applyCompletion(
  notes: NoteBlock[],
  id: string,
  completed: boolean,
): NoteBlock[] {
  return notes.map((note) => (note.id === id ? { ...note, completed } : note));
}
```

- [ ] **Step 4: Rodar e ver passar**

Run: `NODE_ENV=test tsx --test tests/notes-subtasks.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/features/notes/domain/subtasks.ts tests/notes-subtasks.test.js
git commit -m "refactor(notes): domínio de subtarefas sem cascata + índice de inserção de filho"
```

---

### Task 2: Store — estado de expandido (`expandedNoteIds`)

**Files:**
- Modify: `app/features/notes/store/state.ts`, `actions.ts`, `reducer.ts`, `selectors.ts`
- Test: `tests/feature-stores.test.js`

- [ ] **Step 1: Escrever os testes que falham**

Adicione em `tests/feature-stores.test.js` (importando o selector novo):

```js
import { selectExpandedNoteIds } from "../app/features/notes/store/selectors.ts";
```

```js
test("notes reducer toggles/expands/sets expanded ids", () => {
  let state = initialNotesState;

  state = notesReducer(state, notesActions.toggleExpanded("p1"));
  assert.deepEqual(selectExpandedNoteIds(state), ["p1"]);

  state = notesReducer(state, notesActions.toggleExpanded("p1"));
  assert.deepEqual(selectExpandedNoteIds(state), []);

  state = notesReducer(state, notesActions.expand("p2"));
  state = notesReducer(state, notesActions.expand("p2")); // idempotente
  assert.deepEqual(selectExpandedNoteIds(state), ["p2"]);

  state = notesReducer(state, notesActions.setExpanded(["p3"]));
  assert.deepEqual(selectExpandedNoteIds(state), ["p3"]);
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `NODE_ENV=test tsx --test tests/feature-stores.test.js`
Expected: FAIL — `expand`/`toggleExpanded`/`setExpanded`/`selectExpandedNoteIds` inexistentes.

- [ ] **Step 3: Implementar no store**

`state.ts`:

```ts
export interface NotesState {
  notes: NoteBlock[];
  focusedNoteId: string | null;
  expandedNoteIds: string[];
  isLoaded: boolean;
}

export const initialNotesState: NotesState = {
  notes: [],
  focusedNoteId: null,
  expandedNoteIds: [],
  isLoaded: false,
};
```

`actions.ts` — adicione ao union e ao objeto:

```ts
  | { type: "notes/toggleExpanded"; payload: string }
  | { type: "notes/expand"; payload: string }
  | { type: "notes/setExpanded"; payload: string[] }
```

```ts
  toggleExpanded(noteId: string): NotesAction {
    return { type: "notes/toggleExpanded", payload: noteId };
  },
  expand(noteId: string): NotesAction {
    return { type: "notes/expand", payload: noteId };
  },
  setExpanded(noteIds: string[]): NotesAction {
    return { type: "notes/setExpanded", payload: noteIds };
  },
```

`reducer.ts` — adicione os cases:

```ts
    case "notes/toggleExpanded": {
      const id = action.payload;
      const isExpanded = state.expandedNoteIds.includes(id);
      return {
        ...state,
        expandedNoteIds: isExpanded
          ? state.expandedNoteIds.filter((item) => item !== id)
          : [...state.expandedNoteIds, id],
      };
    }
    case "notes/expand":
      return state.expandedNoteIds.includes(action.payload)
        ? state
        : { ...state, expandedNoteIds: [...state.expandedNoteIds, action.payload] };
    case "notes/setExpanded":
      return { ...state, expandedNoteIds: action.payload };
```

`selectors.ts`:

```ts
export function selectExpandedNoteIds(state: NotesState) {
  return state.expandedNoteIds;
}
```

- [ ] **Step 4: Rodar e ver passar**

Run: `NODE_ENV=test tsx --test tests/feature-stores.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/features/notes/store/state.ts app/features/notes/store/actions.ts app/features/notes/store/reducer.ts app/features/notes/store/selectors.ts tests/feature-stores.test.js
git commit -m "feat(notes): estado de subtarefas expandidas no store"
```

---

### Task 3: Provider — `addChildNote`, `toggleExpanded` e remoção da cascata

**Files:**
- Modify: `app/features/notes/store/context.tsx`

- [ ] **Step 1: Ajustar `updateNote` e `indentNote` (sem mexer no pai)**

Em `context.tsx`:
- Importe `applyCompletion` e `resolveChildInsertIndex` de `../domain/subtasks` e **remova** `areAllChildrenCompleted`.
- No `updateNote`, remova o bloco `parentCompletion` inteiro e troque a linha que monta `nextNotes` por:

```ts
      const nextNotes =
        safeUpdates.completed !== undefined
          ? applyCompletion(previousNotes, id, safeUpdates.completed)
          : previousNotes.map((note) => (note.id === id ? { ...note, ...safeUpdates } : note));
```

- Remova o bloco final `if (parentCompletion) { await remoteAdapter.updateFields(...) }`.
- No `indentNote`, remova `shouldUncheckParent` e o trecho que desmarca o pai (a indentação não deve mexer na conclusão do pai).

- [ ] **Step 2: Expor `expandedNoteIds`, `toggleExpanded` e `addChildNote`**

No tipo `NotesContextValue`:

```ts
  expandedNoteIds: string[];
  toggleExpanded: (id: string) => void;
  addChildNote: (parentId: string) => Promise<string | null>;
```

No provider:

```ts
  const expandedNoteIds = selectExpandedNoteIds(state);

  const toggleExpanded = useCallback((id: string) => {
    dispatch(notesActions.toggleExpanded(id));
  }, []);

  const addChildNote = useCallback(
    async (parentId: string) => {
      const previousNotes = notesRef.current;
      const insertIndex = resolveChildInsertIndex(previousNotes, parentId);
      if (insertIndex === null) return null;

      // Se já tem filhas, só revela a lista (não cria outra).
      if (previousNotes.some((note) => note.parentId === parentId)) {
        dispatch(notesActions.expand(parentId));
        return null;
      }

      const newNote = sanitizeNoteBlock({
        id: generateId(),
        text: "",
        isCheckbox: true,
        completed: false,
        parentId,
      });

      const nextNotes = [
        ...previousNotes.slice(0, insertIndex),
        newNote,
        ...previousNotes.slice(insertIndex),
      ];

      setNotesState(nextNotes);
      setFocusedNoteId(newNote.id);
      dispatch(notesActions.expand(parentId));
      markLocalMutation();

      if (isRemote && userId) {
        const ok = await remoteAdapter.insertOne(newNote, insertIndex, userId, date);
        if (!ok) {
          notifyFeedback({ level: "error", message: "Erro ao salvar subtarefa." });
          setNotesState(previousNotes);
          return null;
        }
        scheduleOrderUpdate(nextNotes, userId, date);
      } else {
        localAdapter.save(date, nextNotes);
      }

      return newNote.id;
    },
    [
      userId,
      date,
      isRemote,
      setNotesState,
      scheduleOrderUpdate,
      markLocalMutation,
      setFocusedNoteId,
      notifyFeedback,
    ],
  );
```

Adicione `expandedNoteIds`, `toggleExpanded`, `addChildNote` ao `value`/`useMemo` (deps incluídas).

- [ ] **Step 3: Limpar o expandido ao recarregar**

No efeito de load (o que faz `setLoaded(false); setNotesState([])`), adicione logo em seguida:

```ts
    dispatch(notesActions.setExpanded([]));
```

- [ ] **Step 4: Typecheck**

Run: `npm run typecheck`
Expected: PASS (sem erros novos).

- [ ] **Step 5: Commit**

```bash
git add app/features/notes/store/context.tsx
git commit -m "feat(notes): addChildNote/toggleExpanded e fim da cascata de conclusão"
```

---

### Task 4: View semanal — remover a cascata

**Files:**
- Modify: `app/features/notes/hooks/useWeekNotes.ts`

- [ ] **Step 1: Trocar a cascata por `applyCompletion`**

Em `useWeekNotes.ts`:
- Importe `applyCompletion` de `../domain/subtasks` e **remova** `areAllChildrenCompleted`.
- No `updateNoteOnDate`, remova o cálculo de `parentCompletion` e o bloco que o persiste. Atualize o estado assim:

```ts
      setNotesByDateRaw((prev) => ({
        ...prev,
        [dateStr]: (prev[dateStr] || []).map((note) =>
          note.id === id ? { ...note, ...clean } : note,
        ),
      }));
```

- [ ] **Step 2: Typecheck**

Run: `npm run typecheck`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add app/features/notes/hooks/useWeekNotes.ts
git commit -m "refactor(notes): semana sem cascata de conclusão"
```

---

### Task 5: `NoteBlockComponent` — disclosure, `＋ subtarefa`, `↰` e remover `[]`

**Files:**
- Modify: `app/components/NoteBlock/NoteBlock.tsx`
- Modify: `app/styles/components.css`

- [ ] **Step 1: Remover o atalho `[]`**

Em `handleExtraKeyDown`, apague o bloco:

```ts
    if ((e.currentTarget.textContent || "") === "[" && e.key === "]") {
      e.preventDefault();
      onUpdate({ text: "", isCheckbox: true });
      return true;
    }
```

- [ ] **Step 2: Novas props e render**

Adicione à interface:

```ts
  onAddChild?: () => void;
  hasChildren?: boolean;
  isExpanded?: boolean;
  onToggleExpanded?: () => void;
```

Destruture-as no componente. No topo do `<div className="flex items-start gap-3">`, antes do checkbox:

```tsx
        <span className="note-disclosure-slot">
          {hasChildren && (
            <button
              type="button"
              className={`note-disclosure ${isExpanded ? "open" : ""}`}
              aria-expanded={isExpanded}
              title={isExpanded ? "Recolher subtarefas" : "Mostrar subtarefas"}
              onMouseDown={(e) => e.preventDefault()}
              onTouchEnd={(e) => { e.preventDefault(); onToggleExpanded?.(); }}
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); onToggleExpanded?.(); }}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="9 6 15 12 9 18" />
              </svg>
            </button>
          )}
        </span>
```

Dentro de `.note-actions`, antes do botão de Pendências:

```tsx
          {onAddChild && (
            <button
              type="button"
              className="note-action-btn note-action-btn--subtask"
              title="Adicionar subtarefa"
              onMouseDown={(e) => e.preventDefault()}
              onTouchEnd={(e) => { e.preventDefault(); onAddChild(); }}
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); onAddChild(); }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </button>
          )}
          {onOutdent && note.parentId && (
            <button
              type="button"
              className="note-action-btn note-action-btn--outdent"
              title="Remover subtarefa"
              onMouseDown={(e) => e.preventDefault()}
              onTouchEnd={(e) => { e.preventDefault(); onOutdent(); }}
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); onOutdent(); }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M9 14L4 9l5-5M4 9h11a5 5 0 0 1 5 5v6" />
              </svg>
            </button>
          )}
```

- [ ] **Step 3: CSS**

Em `app/styles/components.css`, perto de `.note-actions`:

```css
  .note-disclosure-slot {
    @apply inline-flex items-center justify-center w-4 shrink-0;
    align-self: center;
  }

  .note-disclosure {
    @apply inline-flex items-center justify-center w-4 h-4 bg-transparent border-0 p-0 cursor-pointer text-theme-text-secondary transition-transform;
  }

  .note-disclosure svg {
    transition: transform 150ms ease;
  }

  .note-disclosure.open svg {
    transform: rotate(90deg);
  }

  .note-action-btn--subtask,
  .note-action-btn--outdent {
    display: none;
  }

  .note-block:focus-within .note-action-btn--subtask,
  .note-block:focus-within .note-action-btn--outdent {
    @apply inline-flex;
  }
```

- [ ] **Step 4: Typecheck**

Run: `npm run typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/components/NoteBlock/NoteBlock.tsx app/styles/components.css
git commit -m "feat(notes): disclosure de subtarefas, botões +subtarefa/remover e remove atalho []"
```

---

### Task 6: `AgendaNotesContent` — render colapsável e confirmação ao excluir

**Files:**
- Modify: `app/routes/agenda/AgendaNotesContent.tsx`

- [ ] **Step 1: Novas props**

Adicione ao `AgendaNotesContentProps` (espelhando `onIndentNote`/`onOutdentNote`):

```ts
  expandedNoteIds: string[];
  onToggleExpanded: (id: string) => void;
  onAddChildNote: (id: string) => void;
```

- [ ] **Step 2: Render colapsável + handlers**

No corpo, antes de `renderNoteRow`:

```tsx
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const requestRemove = (id: string) => {
    if (collectDescendantIds(filteredNotes, id).length > 0) {
      setPendingDeleteId(id);
      return;
    }
    onRemoveNote(id);
  };
```

(`useState` do React e `collectDescendantIds` de `@features/notes/domain/subtasks` já entram nos imports.)

No `NoteBlockComponent` dentro de `renderNoteRow`, passe:

```tsx
        onRemove={() => requestRemove(note.id)}
        onAddChild={
          note.isCheckbox ? () => onAddChildNote(note.id) : undefined
        }
        hasChildren={children.length > 0}
        isExpanded={expandedNoteIds.includes(note.id)}
        onToggleExpanded={() => onToggleExpanded(note.id)}
```

No map de `roots`, renderize as filhas só quando expandido:

```tsx
              {children.length > 0 && expandedNoteIds.includes(note.id) && (
                <div className="subtask-children">
                  {children.map(renderNoteRow)}
                </div>
              )}
```

No fim do retorno, adicione o diálogo:

```tsx
      <ConfirmDialog
        isOpen={pendingDeleteId !== null}
        title="Excluir tarefa com subtarefas"
        message="Esta tarefa tem subtarefas que também serão excluídas. Continuar?"
        confirmLabel="Excluir"
        onConfirm={() => {
          if (pendingDeleteId) onRemoveNote(pendingDeleteId);
          setPendingDeleteId(null);
        }}
        onCancel={() => setPendingDeleteId(null)}
      />
```

(importe `ConfirmDialog` de `@shared/ui` e `SwipeToDeleteRow` já vem de lá; garanta `children` definido dentro do map com `const children = childrenByParent[note.id] ?? [];` antes do `renderNoteRow`.)

- [ ] **Step 3: Typecheck**

Run: `npm run typecheck`
Expected: FAIL só nos pontos de fiação (o componente ainda não recebe as props de quem o renderiza) → resolvido na Task 7.

- [ ] **Step 4: Commit**

```bash
git add app/routes/agenda/AgendaNotesContent.tsx
git commit -m "feat(notes): lista de subtarefas colapsável e confirmação ao excluir pai"
```

---

### Task 7: Fiação (controller → view props → renderer)

**Files:**
- Modify: `app/routes/agenda/useAgendaController.ts`
- Modify: `app/routes/agenda/useAgendaDataSources.ts` (se aplicável)
- Modify: `app/routes/agenda/agendaPanelRenderers.tsx`

- [ ] **Step 1: Puxar do store**

Onde `useNotes()`/`useAgendaDataSources()` já traz `indentNote`/`outdentNote`, adicione `expandedNoteIds`, `toggleExpanded`, `addChildNote`.

- [ ] **Step 2: Passar adiante**

No objeto de props de notas do controller (junto de `onIndentNote`/`onOutdentNote`), adicione:

```ts
      expandedNoteIds,
      onToggleExpanded: (id: string) => {
        toggleExpanded(id);
      },
      onAddChildNote: (id: string) => {
        void addChildNote(id);
      },
```

E propague os mesmos campos em `agendaPanelRenderers.tsx` até `AgendaNotesContent Props`.

- [ ] **Step 3: Typecheck**

Run: `npm run typecheck`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add app/routes/agenda/useAgendaController.ts app/routes/agenda/useAgendaDataSources.ts app/routes/agenda/agendaPanelRenderers.tsx
git commit -m "feat(notes): fiar expandedNoteIds/toggleExpanded/addChildNote até a lista"
```

---

### Task 8: Validação final

- [ ] **Step 1: Rodar a suíte e o build**

Run: `npm test`
Expected: PASS (inclui `notes-subtasks.test.js` e `feature-stores.test.js` atualizados).

Run: `npm run typecheck`
Expected: PASS.

- [ ] **Step 2: Verificação manual**

`npm run dev` e conferir na lista de Notas (desktop e mobile):
- Tarefa sem filhas: ao editar aparece `＋`; clicar cria uma subtarefa vazia já focada e a lista abre.
- Tarefa com filhas: aparece `▸`; clicar abre/fecha; com a lista aberta, `＋` só revela.
- Filha: ao editar aparece `↰`; clicar devolve pra raiz.
- Marcar todas as filhas **não** marca o pai.
- Excluir um pai com filhas pede confirmação.
- Digitar `[` `]` numa linha vazia **não** cria mais tarefa.

- [ ] **Step 3: Encerrar o dev server** (matar o processo iniciado no Step 2).

- [ ] **Step 4: Commit final (se houver ajustes)**

```bash
git add -A
git commit -m "test(notes): validação final das subtarefas v2"
```

---

## Notas de escopo
- **1 nível** mantido; sem multinível.
- **Reorder** de subtarefas continua fora.
- **Estado aberto/fechado** é volátil (reseta no reload/troca de data).
- `CalendarView.tsx` e `WeekSheet.tsx` também renderizam `NoteBlockComponent`, mas **não** recebem as novas props → continuam como hoje (sem disclosure). Se quiser depois, é só passar `hasChildren`/`isExpanded`/`onToggleExpanded` nesses dois.
