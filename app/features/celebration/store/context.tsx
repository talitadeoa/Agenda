import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useNotes } from "@features/notes";
import { useBacklog } from "@features/backlog";
import { useDateNavigation } from "@features/calendar";
import {
  buildCelebrationLabel,
  isDayComplete,
  isRoutineComplete,
  shouldPlayCelebration,
} from "../completion";

export interface CelebrationProviderProps {
  children: ReactNode;
}

export interface CelebrationContextValue {
  celebrationTrigger: number;
  celebrationLabel: string | null;
  trackCompletion: () => void;
  /**
   * Informa se o overlay ainda pode animar este evento. Retorna `true` uma
   * única vez por celebração, mesmo que o overlay seja remontado.
   */
  claimCelebration: (trigger: number) => boolean;
}

const CelebrationContext = createContext<CelebrationContextValue | undefined>(
  undefined,
);

export function CelebrationProvider({ children }: CelebrationProviderProps) {
  const { notes } = useNotes();
  const { backlog } = useBacklog();
  const { selectedDateStr } = useDateNavigation();

  const [celebrationTrigger, setCelebrationTrigger] = useState(0);
  const [celebrationLabel, setCelebrationLabel] = useState<string | null>(null);

  const audioContextRef = useRef<AudioContext | null>(null);
  const completionActionRef = useRef(0);
  const consumedActionRef = useRef(0);
  const shownTriggerRef = useRef(0);
  const celebratedDateRef = useRef(selectedDateStr);
  const prevDayCompleteRef = useRef(false);
  const prevRoutineCompleteRef = useRef(false);
  const prevBacklogCompleteRef = useRef(false);

  const backlogTasks = useMemo(
    () => backlog.filter((item) => item.text.trim().length > 0),
    [backlog],
  );

  const dayComplete = useMemo(() => isDayComplete(notes), [notes]);
  const routineComplete = useMemo(() => isRoutineComplete(notes), [notes]);
  const backlogComplete =
    backlogTasks.length > 0 && backlogTasks.every((task) => task.completed);

  const playCelebrationSound = useCallback(() => {
    if (typeof window === "undefined") return;

    const AudioContextCtor =
      window.AudioContext ||
      (window as typeof window & { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioContextCtor) return;

    try {
      if (!audioContextRef.current) {
        audioContextRef.current = new AudioContextCtor();
      }

      const context = audioContextRef.current;
      if (context.state === "suspended") {
        void context.resume();
      }

      const now = context.currentTime;
      const frequencies = [523.25, 659.25, 783.99, 1046.5, 1318.5];

      frequencies.forEach((frequency, index) => {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        const start = now + index * 0.09;
        const stop = start + 0.18;

        oscillator.type = "sine";
        oscillator.frequency.value = frequency;
        oscillator.detune.value = index % 2 === 0 ? -6 : 6;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.18, start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, stop);

        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.start(start);
        oscillator.stop(stop);
      });

      const sparkle = context.createOscillator();
      const sparkleGain = context.createGain();
      sparkle.type = "triangle";
      sparkle.frequency.setValueAtTime(1760, now + 0.35);
      sparkle.frequency.exponentialRampToValueAtTime(880, now + 0.6);
      sparkleGain.gain.setValueAtTime(0.0001, now + 0.35);
      sparkleGain.gain.exponentialRampToValueAtTime(0.12, now + 0.38);
      sparkleGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);
      sparkle.connect(sparkleGain);
      sparkleGain.connect(context.destination);
      sparkle.start(now + 0.35);
      sparkle.stop(now + 0.72);
    } catch (error) {
      console.warn("AudioContext not available:", error);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (audioContextRef.current) {
        audioContextRef.current.close().catch(() => {});
        audioContextRef.current = null;
      }
    };
  }, []);

  const triggerCelebration = useCallback(
    (label: string) => {
      setCelebrationLabel(label);
      setCelebrationTrigger((value) => value + 1);
      playCelebrationSound();
    },
    [playCelebrationSound],
  );

  const trackCompletion = useCallback(() => {
    completionActionRef.current += 1;
  }, []);

  const claimCelebration = useCallback((trigger: number) => {
    if (!shouldPlayCelebration(trigger, shownTriggerRef.current)) return false;
    shownTriggerRef.current = trigger;
    return true;
  }, []);

  // Trocar de dia (ou sair para outra rota sem data, como Páginas) recarrega as
  // notas. Sem zerar aqui, uma ação pendente de outro dia celebraria a
  // conclusão das notas que acabaram de carregar.
  useEffect(() => {
    if (celebratedDateRef.current === selectedDateStr) return;
    celebratedDateRef.current = selectedDateStr;
    completionActionRef.current = 0;
    consumedActionRef.current = 0;
    prevDayCompleteRef.current = false;
    prevRoutineCompleteRef.current = false;
    prevBacklogCompleteRef.current = false;
  }, [selectedDateStr]);

  useEffect(() => {
    const dayBecameComplete = !prevDayCompleteRef.current && dayComplete;
    const routineBecameComplete =
      !prevRoutineCompleteRef.current && routineComplete;
    const backlogBecameComplete =
      !prevBacklogCompleteRef.current && backlogComplete;

    if (
      (dayBecameComplete || routineBecameComplete || backlogBecameComplete) &&
      completionActionRef.current !== consumedActionRef.current
    ) {
      triggerCelebration(
        buildCelebrationLabel({
          day: dayBecameComplete,
          routine: routineBecameComplete,
          backlog: backlogBecameComplete,
        }),
      );
    }

    // A ação só vale para a mudança de estado que ela mesma provocou; assim uma
    // ação antiga não é reaproveitada por uma recarga de notas.
    consumedActionRef.current = completionActionRef.current;
    prevDayCompleteRef.current = dayComplete;
    prevRoutineCompleteRef.current = routineComplete;
    prevBacklogCompleteRef.current = backlogComplete;
  }, [dayComplete, routineComplete, backlogComplete, triggerCelebration]);

  const value = useMemo<CelebrationContextValue>(
    () => ({
      celebrationTrigger,
      celebrationLabel,
      trackCompletion,
      claimCelebration,
    }),
    [celebrationTrigger, celebrationLabel, trackCompletion, claimCelebration],
  );

  return (
    <CelebrationContext.Provider value={value}>
      {children}
    </CelebrationContext.Provider>
  );
}

export function useCelebrationContext() {
  const context = useContext(CelebrationContext);
  if (!context) {
    throw new Error("useCelebration must be used within a CelebrationProvider");
  }
  return context;
}
