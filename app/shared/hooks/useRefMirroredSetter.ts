import { useCallback, type Dispatch, type MutableRefObject } from "react";

/**
 * Creates a setter that keeps a ref in sync with reducer state so realtime
 * callbacks and rollbacks can read the latest value without stale closures.
 */
export function useRefMirroredSetter<T, A>(
  ref: MutableRefObject<T>,
  dispatch: Dispatch<A>,
  action: (value: T) => A,
): (nextOrUpdater: T | ((prev: T) => T)) => void {
  return useCallback(
    (nextOrUpdater) => {
      const previous = ref.current;
      const next =
        typeof nextOrUpdater === "function"
          ? (nextOrUpdater as (prev: T) => T)(previous)
          : nextOrUpdater;
      ref.current = next;
      dispatch(action(next));
    },
    [ref, dispatch, action],
  );
}
