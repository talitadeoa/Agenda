import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getLunationsForYear } from "@api/lunar";
import { readLunationTexts, writeLunationText } from "@api/lunations";
import { useAuth } from "@core/auth";
import { useDebouncedUpdate } from "@shared/hooks/useDebouncedUpdate";
import { mergeLunationTexts } from "@shared/utils/lunarUtils";
import type { LunationEvent } from "@shared/types";

export interface LunationsData {
  newMoons: LunationEvent[];
  fullMoons: LunationEvent[];
  texts: Record<string, string>;
  loading: boolean;
  updateText: (date: string, text: string) => void;
  flushText: (date: string) => void;
}

export function useLunations(year: number): LunationsData {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const dirtyDatesRef = useRef<Set<string>>(new Set());
  const editVersionsRef = useRef<Map<string, number>>(new Map());

  const { newMoons, fullMoons } = useMemo(
    () => getLunationsForYear(year),
    [year],
  );

  const dates = useMemo(
    () => [...newMoons, ...fullMoons].map((moon) => moon.date),
    [newMoons, fullMoons],
  );

  const persistText = useCallback(
    async (date: string, text: string) => {
      const version = editVersionsRef.current.get(date) ?? 0;
      try {
        await writeLunationText(userId, date, text);
      } finally {
        if ((editVersionsRef.current.get(date) ?? 0) === version) {
          dirtyDatesRef.current.delete(date);
        }
      }
    },
    [userId],
  );

  const { schedule, flush } = useDebouncedUpdate<string>(350, persistText);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    readLunationTexts(userId, dates)
      .then((loaded) => {
        if (cancelled) return;
        setTexts((current) =>
          mergeLunationTexts(loaded, current, dirtyDatesRef.current),
        );
        setLoading(false);
      })
      .catch((error) => {
        console.error("Error loading lunation notes:", error);
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userId, dates]);

  const updateText = useCallback(
    (date: string, text: string) => {
      dirtyDatesRef.current.add(date);
      editVersionsRef.current.set(date, (editVersionsRef.current.get(date) ?? 0) + 1);
      setTexts((prev) => ({ ...prev, [date]: text }));
      schedule(date, text);
    },
    [schedule],
  );

  const flushText = useCallback(
    (date: string) => {
      void flush(date);
    },
    [flush],
  );

  return { newMoons, fullMoons, texts, loading, updateText, flushText };
}
