/**
 * Regras do fallback local (dados anônimos).
 *
 * O fallback existe para quem usa o app sem login. Depois de um logoff o
 * provider ainda renderiza, por um commit, o estado que veio do servidor:
 * gravar isso em `localStorage` faz o login seguinte reenviar tarefas que já
 * existem na conta. Por isso a transição "logado → anônimo" nunca persiste.
 */
export interface LocalFallbackDecisionInput {
  isLoggedIn: boolean;
  isLoaded: boolean;
  /** `true` no commit em que o usuário acabou de deslogar. */
  identityChangedFromRemote: boolean;
  json: string;
  previousJson: string;
}

export function shouldPersistLocalFallback({
  isLoggedIn,
  isLoaded,
  identityChangedFromRemote,
  json,
  previousJson,
}: LocalFallbackDecisionInput): boolean {
  if (isLoggedIn) return false;
  if (!isLoaded) return false;
  if (identityChangedFromRemote) return false;
  return json !== previousJson;
}

/**
 * `true` quando a identidade atual é anônima e a anterior era de uma conta.
 * Nesse commit o estado em memória ainda pertence à conta e não pode ser
 * persistido como dado local nem expandido em rotinas/boas-vindas.
 */
export function isRemoteToAnonymousTransition(
  previousUserId: string | null | undefined,
  currentUserId: string | null | undefined,
): boolean {
  return Boolean(previousUserId) && !currentUserId;
}
