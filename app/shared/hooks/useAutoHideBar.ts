import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type FocusEvent as ReactFocusEvent,
  type RefObject,
} from "react";

/**
 * Barra auto-oculta do desktop.
 *
 * A barra fica recolhida (liberando espaço) e surge quando o ponteiro encosta
 * na borda correspondente: topo para a barra horizontal, esquerda para a
 * vertical. O hook cuida do estado de revelação, do tamanho natural da barra
 * (para animar o espaço ocupado) e da preferência persistida pelo usuário.
 */

export type AutoHideOrientation = "horizontal" | "vertical";

/** Faixa (em px) a partir da borda da viewport que revela a barra. */
const EDGE_ZONE_PX = 10;
/** Espera antes de recolher, para o ponteiro atravessar vãos/menus. */
const HIDE_DELAY_MS = 420;

export const AUTO_HIDE_BAR_STORAGE_KEY = "Agenda_auto_hide_bar";
export const AUTO_HIDE_BAR_DEFAULT = false;

const EMPTY_STYLE: CSSProperties = {};

/** Painéis ancorados na barra: enquanto abertos, a barra não recolhe. */
const OPEN_OVERLAY_SELECTOR =
  ".user-menu-panel, .vertical-nav-search-panel";

function hasOpenOverlay(slot: HTMLElement | null): boolean {
  return Boolean(slot?.querySelector(OPEN_OVERLAY_SELECTOR));
}

// ─── Preferência (store externo simples, sincronizado entre componentes) ───

export function resolveAutoHideBarPreference(stored: string | null): boolean {
  if (stored === "1" || stored === "true") return true;
  if (stored === "0" || stored === "false") return false;
  return AUTO_HIDE_BAR_DEFAULT;
}

let cachedPreference: boolean | null = null;
let storageListenerRef: ((event: StorageEvent) => void) | null = null;
const preferenceListeners = new Set<() => void>();

function readPreferenceSnapshot(): boolean {
  if (typeof window === "undefined") return AUTO_HIDE_BAR_DEFAULT;
  if (cachedPreference === null) {
    try {
      cachedPreference = resolveAutoHideBarPreference(
        window.localStorage.getItem(AUTO_HIDE_BAR_STORAGE_KEY),
      );
    } catch {
      cachedPreference = AUTO_HIDE_BAR_DEFAULT;
    }
  }
  return cachedPreference;
}

function subscribePreference(listener: () => void): () => void {
  preferenceListeners.add(listener);

  // Mantém outras abas em sincronia com a mesma preferência.
  if (preferenceListeners.size === 1 && typeof window !== "undefined") {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== AUTO_HIDE_BAR_STORAGE_KEY) return;
      cachedPreference = null;
      for (const current of preferenceListeners) current();
    };
    window.addEventListener("storage", handleStorage);
    storageListenerRef = handleStorage;
  }

  return () => {
    preferenceListeners.delete(listener);
    if (preferenceListeners.size === 0 && storageListenerRef) {
      window.removeEventListener("storage", storageListenerRef);
      storageListenerRef = null;
    }
  };
}

function getServerPreferenceSnapshot(): boolean {
  return AUTO_HIDE_BAR_DEFAULT;
}

export function setAutoHideBarPreference(next: boolean): void {
  cachedPreference = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(AUTO_HIDE_BAR_STORAGE_KEY, next ? "1" : "0");
    } catch {
      // ignore localStorage failures
    }
  }
  for (const listener of preferenceListeners) listener();
}

export function useAutoHideBarPreference() {
  const autoHideBar = useSyncExternalStore(
    subscribePreference,
    readPreferenceSnapshot,
    getServerPreferenceSnapshot,
  );

  return { autoHideBar, setAutoHideBar: setAutoHideBarPreference };
}

// ─── Estado de revelação ───────────────────────────────────────────────────

export interface UseAutoHideBarParams {
  orientation: AutoHideOrientation;
  /** Quando falso a barra fica sempre visível e sem mudança de layout. */
  enabled: boolean;
}

export interface AutoHideBarSlotState {
  /** `false` durante SSR/hidratação e quando a preferência está desligada. */
  isEnabled: boolean;
  /** `true` quando a barra está recolhida (some da tela e libera espaço). */
  isHidden: boolean;
  slotRef: RefObject<HTMLDivElement | null>;
  /** Tamanho do espaço ocupado; anima de/para 0 conforme a revelação. */
  slotStyle: CSSProperties;
  onFocus: (event: ReactFocusEvent<HTMLDivElement>) => void;
  onBlur: (event: ReactFocusEvent<HTMLDivElement>) => void;
}

export function useAutoHideBar({
  orientation,
  enabled: autoHideEnabled,
}: UseAutoHideBarParams): AutoHideBarSlotState {
  // Só habilita depois de montar: SSR e primeira renderização do cliente
  // ficam iguais (barra visível), evitando mismatch de hidratação.
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const isEnabled = autoHideEnabled && mounted;

  const [isRevealed, setIsRevealed] = useState(false);
  const [naturalSize, setNaturalSize] = useState<number | null>(null);
  const [hasMeasured, setHasMeasured] = useState(false);
  const slotRef = useRef<HTMLDivElement | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const revealedRef = useRef(false);

  const setRevealed = useCallback((next: boolean) => {
    revealedRef.current = next;
    setIsRevealed(next);
  }, []);

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const reveal = useCallback(() => {
    clearHideTimer();
    setRevealed(true);
  }, [clearHideTimer, setRevealed]);

  const scheduleHide = useCallback(() => {
    if (hideTimerRef.current !== null) return;
    hideTimerRef.current = window.setTimeout(() => {
      hideTimerRef.current = null;
      setRevealed(false);
    }, HIDE_DELAY_MS);
  }, [setRevealed]);

  useEffect(() => clearHideTimer, [clearHideTimer]);

  // Mede o tamanho natural da barra (altura no header, largura na nav) para
  // animar o espaço ocupado sem depender de medidas fixas.
  useEffect(() => {
    const slot = slotRef.current;
    const bar = slot?.firstElementChild;
    if (!(bar instanceof HTMLElement)) return;

    const measure = () => {
      if (orientation === "horizontal") {
        setNaturalSize(bar.getBoundingClientRect().height || null);
        setHasMeasured(true);
        return;
      }
      // A nav vertical tem margem própria: soma as margens da barra ao
      // conteúdo, que continua medível mesmo com o slot recolhido.
      const styles = window.getComputedStyle(bar);
      const margins =
        (Number.parseFloat(styles.marginLeft) || 0) +
        (Number.parseFloat(styles.marginRight) || 0);
      const width = bar.getBoundingClientRect().width || 0;
      setNaturalSize(width + margins || null);
      setHasMeasured(true);
    };

    measure();
    if (typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(measure);
    observer.observe(bar);
    return () => observer.disconnect();
  }, [orientation]);

  // Revela ao encostar na borda; recolhe quando o ponteiro sai da barra.
  useEffect(() => {
    if (!isEnabled) return;

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType && event.pointerType !== "mouse") return;

      if (!revealedRef.current) {
        const nearEdge =
          orientation === "horizontal"
            ? event.clientY <= EDGE_ZONE_PX
            : event.clientX <= EDGE_ZONE_PX;
        if (nearEdge) reveal();
        return;
      }

      const slot = slotRef.current;
      const target = event.target;
      if (slot && target instanceof Node && slot.contains(target)) {
        clearHideTimer();
        return;
      }
      if (hasOpenOverlay(slot)) {
        clearHideTimer();
        return;
      }
      scheduleHide();
    };

    // Ponteiro saiu da janela: recolhe sem esperar o próximo movimento.
    const handleLeave = (event: MouseEvent) => {
      if (event.relatedTarget) return;
      if (hasOpenOverlay(slotRef.current)) return;
      scheduleHide();
    };

    // Esc também recolhe (volta a barra ao estado padrão do desktop).
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (hasOpenOverlay(slotRef.current)) return;
      setRevealed(false);
    };

    document.addEventListener("pointermove", handlePointerMove, {
      passive: true,
    });
    document.addEventListener("mouseleave", handleLeave);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("mouseleave", handleLeave);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [clearHideTimer, isEnabled, orientation, reveal, scheduleHide, setRevealed]);

  // Barra recolhida + foco dentro dela (navegação por teclado): mostra de novo.
  useEffect(() => {
    if (!isEnabled) return;
    const slot = slotRef.current;
    if (slot && slot.contains(document.activeElement)) reveal();
  }, [isEnabled, reveal]);

  const handleFocus = useCallback(() => {
    if (!isEnabled) return;
    reveal();
  }, [isEnabled, reveal]);

  const handleBlur = useCallback(
    (event: ReactFocusEvent<HTMLDivElement>) => {
      if (!isEnabled) return;
      const next = event.relatedTarget;
      if (next instanceof Node && event.currentTarget.contains(next)) return;
      scheduleHide();
    },
    [isEnabled, scheduleHide],
  );

  const isHidden = isEnabled && !isRevealed;

  const slotStyle = useMemo<CSSProperties>(() => {
    if (!isEnabled) return EMPTY_STYLE;

    // Recolhida já no primeiro frame (sem transição) para não piscar a barra.
    const size = isHidden ? 0 : (naturalSize ?? undefined);
    const style: CSSProperties =
      orientation === "horizontal" ? { height: size } : { width: size };
    return hasMeasured ? style : { ...style, transition: "none" };
  }, [hasMeasured, isEnabled, isHidden, naturalSize, orientation]);

  return {
    isEnabled,
    isHidden,
    slotRef,
    slotStyle,
    onFocus: handleFocus,
    onBlur: handleBlur,
  };
}
