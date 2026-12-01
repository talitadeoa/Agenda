# Subtarefas v2 — colapsáveis e acessíveis no mobile

Data: 2026-11-01
Status: aprovado (aguardando plano de implementação)

## Objetivo
Tornar a criação e o uso de subtarefas **claros e funcionais nos dois ambientes**
(desktop e mobile), mantendo **1 nível** de hierarquia.

Hoje a única forma de aninhar é a tecla `Tab` / `Shift+Tab` (só desktop), o atalho
`[]` de criar tarefa é obscuro e não funciona no celular, e a cascata de conclusão
muda o estado do pai sem a pessoa tocar nele.

## Problema atual (dores escolhidas)
1. **Não dá pra criar/desfazer subtarefa no mobile** — só `Tab` no desktop.
2. **Atalho `[]` de criar tarefa é ruim** — obscuro e não dispara no teclado virtual.
3. **Só existe 1 nível** — mantido: permanece 1 nível.

Referências de código:
- `app/components/NoteBlock/NoteBlock.tsx` — `handleExtraKeyDown` trata `Tab`/`Shift+Tab`
  e o truque `[]`.
- `app/features/notes/domain/subtasks.ts` — `groupNotesByParent`, `resolveIndentParent`,
  `areAllChildrenCompleted`, `collectDescendantIds`.
- `app/features/notes/store/context.tsx` — `indentNote`/`outdentNote`, cascata no
  `updateNote`, `removeNote` (exclusão em cascata).
- `app/routes/agenda/AgendaNotesContent.tsx` — render de `subtask-group`/`subtask-children`.

## Design aprovado

### 1. Colapso (disclosure)
- Subtarefas **colapsadas por padrão**.
- O pai mostra **só um `▸`** (sem contador), **sempre visível** e tocável, pra abrir/fechar.
- O `▸` só aparece quando a tarefa **tem filhas**.
- Estado aberto/fechado é **volátil** (só na sessão; não persiste entre reloads/dias).

### 2. Criar subtarefa
- Enquanto a tarefa está **editando/focada**, surge um `＋ subtarefa`.
  - Sem filhas: cria uma **vazia**, abre a lista e já foca pra digitar.
  - Com filhas: apenas **abre a lista**.
- Dentro de uma filha, `Enter` cria a **próxima filha** do mesmo pai.
- Funciona igual no **desktop e no mobile**.

### 3. Desaninhar
- Ao editar uma **filha**, aparece um `↰` que a devolve pra raiz (reaproveita `outdentNote`).

### 4. Conclusão do pai
- **Sem cascata automática.** O pai só muda de estado quando você marca/desmarca ele.
- Remover o uso de `areAllChildrenCompleted` em `context.tsx` (`updateNote`) e
  `useWeekNotes.ts`.

### 5. Excluir
- Apagar um pai com filhas **pede confirmação** (hoje apaga as filhas silenciosamente,
  e com a lista colapsada isso fica invisível).

### 6. Atalho `[]`
- **Remover** o truque `[]` de criar tarefa (`NoteBlock.tsx`).
- Criação passa a ser só por ação explícita: botão `Tarefa` (desktop), `＋`/segurar no
  FAB (mobile).

## Fora de escopo
- Multinível (permanece 1 nível).
- Reordenar subtarefas (não é possível hoje; mantido fora).
- Persistência do estado aberto/fechado.
- Notificações / lembretes.

## Impacto no código (previsto)
- `NoteBlock.tsx`: remover o truque `[]`; adicionar os botões `＋ subtarefa` e `↰`
  (visíveis ao editar); disparar o expandir.
- `AgendaNotesContent.tsx` (+ `components.css`, `mobile.css`): render colapsável e o `▸`.
- `context.tsx`: `addChildNote(id)`, estado de expandido, remover a cascata,
  `removeNote` com confirmação.
- `domain/subtasks.ts`: `areAllChildrenCompleted` deixa de ser usado (avaliar remoção);
  manter `groupNotesByParent`, `resolveIndentParent`, `collectDescendantIds`.
- `useWeekNotes.ts`: remover a cascata.

## Testes
- Criar subtarefa via `＋` (vazia) e via `Enter` (próxima filha).
- `▸` abre/fecha; some quando não há filhas.
- Sem cascata: marcar todas as filhas não marca o pai; desmarcar não desmarca.
- `↰` devolve a filha pra raiz.
- Excluir pai com filhas pede confirmação.
- `[]` não cria mais tarefa.
