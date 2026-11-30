/**
 * Cache de sessão em memória: 1 load por chave, com dedupe de chamadas
 * concorrentes. Vive até a página ser recarregada.
 */
export function createSessionCache<T>() {
  const values = new Map<string, T>();
  const pending = new Map<string, Promise<T>>();

  async function getOrLoad(
    key: string,
    loader: () => Promise<T>,
  ): Promise<T> {
    if (values.has(key)) return values.get(key) as T;

    const inFlight = pending.get(key);
    if (inFlight) return inFlight;

    const request = (async () => {
      try {
        const value = await loader();
        values.set(key, value);
        return value;
      } finally {
        pending.delete(key);
      }
    })();

    pending.set(key, request);
    return request;
  }

  return {
    has: (key: string) => values.has(key),
    get: (key: string) => values.get(key),
    set: (key: string, value: T) => {
      values.set(key, value);
    },
    clear: (key?: string) => {
      if (key === undefined) {
        values.clear();
        pending.clear();
        return;
      }
      values.delete(key);
      pending.delete(key);
    },
    getOrLoad,
  };
}
