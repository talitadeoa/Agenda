import { useCallback, useState } from "react";

/**
 * State for a ConfirmDialog driven by an optional value (usually an id).
 * `request(value)` opens, `confirm(action)` runs the action with the value
 * and closes, `close` cancels.
 */
export function useConfirmDialog<T = undefined>() {
  const [value, setValue] = useState<T | null>(null);

  const request = useCallback((next?: T) => {
    setValue((next ?? undefined) as T | null);
  }, []);

  const close = useCallback(() => setValue(null), []);

  const confirm = useCallback(
    (action: (confirmed: T) => void) => {
      if (value === null) return;
      setValue(null);
      action(value);
    },
    [value],
  );

  return { isOpen: value !== null, request, close, confirm };
}
