import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useReducer,
  useSyncExternalStore,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type TouchEvent as ReactTouchEvent,
} from "react";

import {
  useBacklogDrag,
  useMobileSurfaceGestures,
  usePageItemSwipeDelete,
  interactionActions,
  interactionReducer,
  initialInteractionState,
  type InteractionSurface,
} from "@features/interaction";
import {
  MOBILE_VIEWPORT_BREAKPOINT,
  MOBILE_VIEWPORT_MEDIA_QUERY as MOBILE_MEDIA_QUERY,
} from "@shared/utils/viewport";
import { mobileReducer } from "./reducer";
import { mobileActions } from "./actions";
import { initialMobileState } from "./state";
import type { MobileSheet, MobileWeekLayout } from "./state";

const MOBILE_BACKLOG_MIN_RATIO = 0.28;
const MOBILE_BACKLOG_MAX_RATIO = 0.78;

const getIsMobileSnapshot = () => {
  if (typeof window === "undefined") return false;
  if (typeof window.matchMedia === "function") {
    return window.matchMedia(MOBILE_MEDIA_QUERY).matches;
  }
  return window.innerWidth <= MOBILE_VIEWPORT_BREAKPOINT;
};

const subscribeIsMobile = (onStoreChange: () => void) => {
  if (typeof window === "undefined") return () => {};
  if (typeof window.matchMedia === "function") {
    const mediaQueryList = window.matchMedia(MOBILE_MEDIA_QUERY);
    const handleChange = (_event?: MediaQueryListEvent) => {
      onStoreChange();
    };
    if (typeof mediaQueryList.addEventListener === "function") {
      mediaQueryList.addEventListener("change", handleChange);
      return () => mediaQueryList.removeEventListener("change", handleChange);
    }
    if (typeof mediaQueryList.addListener === "function") {
      mediaQueryList.addListener(handleChange);
      return () => mediaQueryList.removeListener(handleChange);
    }
  }
  const handleResize = () => onStoreChange();
  window.addEventListener("resize", handleResize);
  return () => window.removeEventListener("resize", handleResize);
};

export interface MobileProviderProps {
  children: ReactNode;
}

export interface MobileContextValue {
  isMobile: boolean;
  activeSheet: MobileSheet;
  isMobileMenuOpen: boolean;
  mobileCalendarOpen: boolean;
  mobileWeekOpen: boolean;
  mobileBacklogOpen: boolean;
  mobileBacklogRatio: number;
  mobilePageSheetOpen: boolean;
  /** Formato da semana mobile: grade de horários ou lista de dias. */
  mobileWeekLayout: MobileWeekLayout;
  surfaceBehindBacklog: InteractionSurface;
  swipedPageId: string | null;
  pageToDelete: string | null;
  setSwipedPageId: (id: string | null) => void;
  setPageToDelete: (id: string | null) => void;
  openMobileMenu: () => void;
  closeMobileMenu: () => void;
  toggleMobileCalendar: () => void;
  closeMobileCalendar: () => void;
  openMobileCalendar: () => void;
  toggleMobileWeek: () => void;
  openMobileWeek: () => void;
  closeMobileWeek: () => void;
  setMobileWeekLayout: (layout: MobileWeekLayout) => void;
  openMobilePageSheet: () => void;
  closeMobilePageSheet: () => void;
  openMobileBacklog: () => void;
  closeMobileBacklog: () => void;
  resetMobileSheets: () => void;
  resetPageSheet: () => void;
  handleMobileTouchStart: (e: ReactTouchEvent) => void;
  handleMobileTouchEnd: (e: ReactTouchEvent) => void;
  handlePageItemPointerDown: (
    id: string,
    e: ReactPointerEvent<HTMLButtonElement>,
  ) => void;
  handlePageItemPointerMove: (
    id: string,
    e: ReactPointerEvent<HTMLButtonElement>,
  ) => void;
  handlePageItemPointerUp: (
    id: string,
    e: ReactPointerEvent<HTMLButtonElement>,
  ) => void;
  handlePageItemPointerCancel: (
    id: string,
    e: ReactPointerEvent<HTMLButtonElement>,
  ) => void;
  handleBacklogHandlePointerDown: (e: ReactPointerEvent) => void;
  mobileBacklogHeight: string;
}

const MobileContext = createContext<MobileContextValue | undefined>(undefined);

export function MobileProvider({ children }: MobileProviderProps) {
  const isMobile = useSyncExternalStore(
    subscribeIsMobile,
    getIsMobileSnapshot,
    () => false,
  );

  const [mobileState, mobileDispatch] = useReducer(mobileReducer, initialMobileState);
  const [interactionState, interactionDispatch] = useReducer(
    interactionReducer,
    initialInteractionState,
  );
  const { mobileBacklogRatio, swipedPageId, pageToDelete, mobileWeekLayout } = mobileState;
  // Surface state is sourced from interaction core; mobile reducer keeps auxiliary UI flags.
  const activeSheet = interactionState.activeSurface;
  const surfaceBehindBacklog =
    activeSheet === "backlog" ? interactionState.previousSurface : null;

  const setActiveSheet = useCallback((sheet: MobileSheet) => {
    interactionDispatch(interactionActions.setActiveSurface(sheet));
  }, []);

  const openSurface = useCallback((sheet: Exclude<MobileSheet, null>) => {
    interactionDispatch(interactionActions.openSurface(sheet));
  }, []);

  const closeSurface = useCallback((sheet?: Exclude<MobileSheet, null>) => {
    interactionDispatch(interactionActions.closeSurface(sheet));
  }, []);

  const toggleSurface = useCallback((sheet: Exclude<MobileSheet, null>) => {
    interactionDispatch(interactionActions.toggleSurface(sheet));
  }, []);

  const resetSurfaceState = useCallback(() => {
    interactionDispatch(interactionActions.resetSurfaceState());
  }, []);

  const setMobileBacklogRatio = useCallback((ratio: number) => {
    mobileDispatch(mobileActions.setMobileBacklogRatio(ratio));
  }, []);

  const setSwipedPageId = useCallback((id: string | null) => {
    mobileDispatch(mobileActions.setSwipedPageId(id));
  }, []);

  const setPageToDelete = useCallback((id: string | null) => {
    mobileDispatch(mobileActions.setPageToDelete(id));
  }, []);

  useEffect(() => {
    if (activeSheet !== "pages" && pageToDelete) {
      setPageToDelete(null);
    }
  }, [activeSheet, pageToDelete]);

  const openMobileMenu = useCallback(() => {
    openSurface("menu");
  }, [openSurface]);

  const closeMobileMenu = useCallback(() => {
    closeSurface("menu");
  }, [closeSurface]);

  const toggleMobileCalendar = useCallback(() => {
    toggleSurface("calendar");
  }, [toggleSurface]);

  const closeMobileCalendar = useCallback(() => {
    closeSurface("calendar");
  }, [closeSurface]);

  const openMobileCalendar = useCallback(() => {
    openSurface("calendar");
  }, [openSurface]);

  const toggleMobileWeek = useCallback(() => {
    toggleSurface("week");
  }, [toggleSurface]);

  const setMobileWeekLayout = useCallback((layout: MobileWeekLayout) => {
    mobileDispatch(mobileActions.setMobileWeekLayout(layout));
  }, []);

  const openMobileWeek = useCallback(() => {
    openSurface("week");
  }, [openSurface]);

  const closeMobileWeek = useCallback(() => {
    closeSurface("week");
  }, [closeSurface]);

  const openMobilePageSheet = useCallback(() => {
    openSurface("pages");
    setSwipedPageId(null);
    setPageToDelete(null);
  }, [openSurface, setSwipedPageId, setPageToDelete]);

  const closeMobilePageSheet = useCallback(() => {
    closeSurface("pages");
    setSwipedPageId(null);
  }, [closeSurface, setSwipedPageId]);

  const openBacklogSurface = useCallback(() => {
    setActiveSheet("backlog");
  }, [setActiveSheet]);

  const closeBacklogSurface = useCallback(() => {
    closeSurface("backlog");
  }, [closeSurface]);

  const {
    clearDragListeners: clearBacklogDragListeners,
    handlePointerDown: handleBacklogHandlePointerDown,
  } = useBacklogDrag({
    backlogRatio: mobileBacklogRatio,
    minRatio: MOBILE_BACKLOG_MIN_RATIO,
    maxRatio: MOBILE_BACKLOG_MAX_RATIO,
    onOpenBacklog: openBacklogSurface,
    onCloseBacklog: closeBacklogSurface,
    onSetBacklogRatio: setMobileBacklogRatio,
  });

  const closeMobileBacklog = useCallback(() => {
    clearBacklogDragListeners();
    closeSurface("backlog");
  }, [clearBacklogDragListeners, closeSurface]);

  const { handleTouchStart: handleMobileTouchStart, handleTouchEnd: handleMobileTouchEnd } =
    useMobileSurfaceGestures({
      activeSurface: activeSheet,
      onOpenMenu: openMobileMenu,
      onOpenPages: openMobilePageSheet,
      onSetSurface: setActiveSheet,
      onSetBacklogRatio: setMobileBacklogRatio,
      backlogMaxRatio: MOBILE_BACKLOG_MAX_RATIO,
    });

  const resetMobileSheets = useCallback(() => {
    clearBacklogDragListeners();
    resetSurfaceState();
    setSwipedPageId(null);
    setPageToDelete(null);
  }, [clearBacklogDragListeners, resetSurfaceState, setSwipedPageId, setPageToDelete]);

  useEffect(() => {
    if (!isMobile) resetMobileSheets();
  }, [isMobile, resetMobileSheets]);

  const {
    handlePointerDown: handlePageItemPointerDown,
    handlePointerMove: handlePageItemPointerMove,
    handlePointerUp: handlePageItemPointerUp,
    handlePointerCancel: handlePageItemPointerCancel,
  } = usePageItemSwipeDelete({
    onSetSwipedPageId: setSwipedPageId,
  });

  const resetPageSheet = useCallback(() => {
    closeSurface("pages");
    setSwipedPageId(null);
  }, [closeSurface, setSwipedPageId]);

  const isMobileMenuOpen = activeSheet === "menu";
  const mobileCalendarOpen = activeSheet === "calendar";
  const mobileWeekOpen = activeSheet === "week";
  const mobileBacklogOpen = activeSheet === "backlog";
  const mobilePageSheetOpen = activeSheet === "pages";

  const value: MobileContextValue = {
    isMobile,
    activeSheet,
    isMobileMenuOpen,
    mobileCalendarOpen,
    mobileWeekOpen,
    mobileBacklogOpen,
    mobileBacklogRatio,
    mobilePageSheetOpen,
    mobileWeekLayout,
    surfaceBehindBacklog,
    swipedPageId,
    pageToDelete,
    setSwipedPageId,
    setPageToDelete,
    openMobileMenu,
    closeMobileMenu,
    toggleMobileCalendar,
    closeMobileCalendar,
    openMobileCalendar,
    toggleMobileWeek,
    openMobileWeek,
    closeMobileWeek,
    setMobileWeekLayout,
    openMobilePageSheet,
    closeMobilePageSheet,
    openMobileBacklog: openBacklogSurface,
    closeMobileBacklog,
    resetMobileSheets,
    resetPageSheet,
    handleMobileTouchStart,
    handleMobileTouchEnd,
    handlePageItemPointerDown,
    handlePageItemPointerMove,
    handlePageItemPointerUp,
    handlePageItemPointerCancel,
    handleBacklogHandlePointerDown,
    mobileBacklogHeight: `${(mobileBacklogRatio * 100).toFixed(2)}dvh`,
  };

  return <MobileContext.Provider value={value}>{children}</MobileContext.Provider>;
}

export function useMobileContext() {
  const context = useContext(MobileContext);
  if (!context) {
    throw new Error("useMobileUI must be used within a MobileProvider");
  }
  return context;
}
