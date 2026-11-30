import { useRef } from "react";

/**
 * Reseta o estado do store durante o render quando a identidade (usuário) muda.
 *
 * Resetar no render (e não em efeito) é essencial no fluxo de logoff: os
 * efeitos dos providers filhos rodam *antes* dos efeitos do pai, então um
 * NotesProvider ainda veria as rotinas da conta no mesmo commit em que o
 * usuário deslogou — e materializaria ocorrências novas com ids novos, que o
 * próximo login reenvia como tarefas duplicadas.
 *
 * Deve ser chamado depois de declarar os refs/setters do provider e antes de
 * `useAuthGatedInit`, sempre com `user?.id`.
 */
export function useIdentityReset(
  userId: string | null | undefined,
  reset: () => void,
): void {
  const identity = userId ?? "local";
  const identityRef = useRef(identity);

  if (identityRef.current !== identity) {
    identityRef.current = identity;
    reset();
  }
}
