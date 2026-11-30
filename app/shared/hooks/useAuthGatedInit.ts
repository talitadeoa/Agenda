import { useEffect, useRef } from "react";

/**
 * Runs `init` once per auth identity (user id or "local"), re-running only
 * when the identity changes. Marks the key before running so StrictMode
 * double-invocations don't double-load.
 */
export function useAuthGatedInit(
  user: { id: string } | null | undefined,
  authReady: boolean,
  init: (userId: string | null) => void,
): void {
  const hasInitializedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!authReady) return;
    const initKey = user?.id || "local";
    if (hasInitializedRef.current === initKey) return;
    hasInitializedRef.current = initKey;
    init(user?.id ?? null);
  }, [user?.id, user, authReady, init]);
}
