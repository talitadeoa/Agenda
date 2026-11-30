import { useEffect, useRef } from "react";
import { setLocalData } from "@shared/utils/localStorageSync";
import { shouldPersistLocalFallback } from "@shared/utils/localFallback";

/**
 * Persists data to localStorage only when the user is NOT logged in.
 * Deduplicates writes by comparing JSON snapshots.
 *
 * A transição logado → anônimo é ignorada: nesse commit o estado ainda é o do
 * servidor (o reset para os dados locais acontece no mesmo ciclo), então
 * persistir gravaria tarefas da conta no `localStorage` e o próximo login as
 * reenviaria — a duplicação de logoff/login.
 */
export function useLocalFallbackSync<T>(
  storageKey: string,
  data: T[],
  isLoggedIn: boolean,
  isLoaded: boolean | React.RefObject<boolean>,
) {
  const prevJsonRef = useRef<string>("");
  const wasLoggedInRef = useRef<boolean>(isLoggedIn);

  useEffect(() => {
    const json = JSON.stringify(data);
    const identityChangedFromRemote = wasLoggedInRef.current && !isLoggedIn;
    wasLoggedInRef.current = isLoggedIn;

    const loaded =
      typeof isLoaded === "boolean" ? isLoaded : isLoaded.current;

    const persist = shouldPersistLocalFallback({
      isLoggedIn,
      isLoaded: loaded,
      identityChangedFromRemote,
      json,
      previousJson: prevJsonRef.current,
    });

    prevJsonRef.current = json;
    if (persist) setLocalData(storageKey, data);
  }, [data, isLoggedIn, storageKey, isLoaded]);
}
