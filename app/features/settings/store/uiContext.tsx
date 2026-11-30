import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type Dispatch,
  type SetStateAction,
} from "react";
import type { ThemeName, ThemePrefs } from "@shared/types";
import {
  EMPTY_THEME_PREFS,
  KNOWN_THEME_SET,
  resolveThemePrefsSync,
  resolveThemeSelection,
  toggleThemeSlot,
} from "@shared/constants/themes";
import { themePrefsRemote } from "@api/themePrefs";
import { useAuth } from "@core/auth";
import {
  THEME_PREFS_STORAGE_KEY,
  resolveStateAction,
  resolveStoredThemeState,
  resolveStoredUiSettings,
  resolveThemeColorFromCssVar,
  resolveThemePrefsFromStorage,
  setThemeColorMetaContent,
} from "./modules/uiSettings";
import type {
  UiSettingsContextValue,
  UiSettingsProviderProps,
} from "./contracts";
import { settingsActions, type SettingsAction } from "./actions";
import { settingsReducer } from "./reducer";
import {
  selectBarOrientation,
  selectCalendarRange,
  selectCheckboxStyle,
  selectDarkTheme,
  selectLightTheme,
  selectPrimaryView,
  selectShowMoonPhase,
  selectTheme,
} from "./selectors";
import { initialSettingsState, type SettingsState } from "./state";

const UI_STORAGE_KEY = "Agenda_ui_settings";

type UiSettingsState = Pick<
  SettingsState,
  | "barOrientation"
  | "primaryView"
  | "showMoonPhase"
  | "calendarRange"
>;

const pickUiSettings = (state: SettingsState): UiSettingsState => ({
  barOrientation: state.barOrientation,
  primaryView: state.primaryView,
  showMoonPhase: state.showMoonPhase,
  calendarRange: state.calendarRange,
});

const DEFAULT_UI_SETTINGS = pickUiSettings(initialSettingsState);

const UiSettingsContext = createContext<UiSettingsContextValue | undefined>(
  undefined,
);

export function assertUiSettingsContext(
  context: UiSettingsContextValue | undefined,
): UiSettingsContextValue {
  if (!context) {
    throw new Error("UI settings hooks must be used within UiSettingsProvider");
  }
  return context;
}

export function UiSettingsProvider({ children }: UiSettingsProviderProps) {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const [state, dispatch] = useReducer(
    settingsReducer,
    undefined,
    (): SettingsState => {
      const inBrowser = typeof window !== "undefined";
      const storedTheme = resolveStoredThemeState({
        storedTheme: inBrowser ? localStorage.getItem("Agenda_theme") : null,
        storedCheckbox: inBrowser ? localStorage.getItem("Agenda_checkbox_style") : null,
        knownThemeSet: KNOWN_THEME_SET,
        fallbackTheme: initialSettingsState.theme,
        defaultCheckboxStyle: initialSettingsState.checkboxStyle,
      });
      const storedUi = resolveStoredUiSettings(
        inBrowser ? localStorage.getItem(UI_STORAGE_KEY) : null,
        DEFAULT_UI_SETTINGS,
      );
      const themePrefs = inBrowser
        ? resolveThemePrefsFromStorage(localStorage)
        : EMPTY_THEME_PREFS;
      const theme = inBrowser
        ? resolveThemeSelection(themePrefs)
        : storedTheme.theme;

      return {
        ...initialSettingsState,
        ...storedUi,
        ...storedTheme,
        lightTheme: themePrefs.lightTheme,
        darkTheme: themePrefs.darkTheme,
        themePrefsUpdatedAt: themePrefs.updatedAt,
        theme,
      };
    },
  );
  const theme = selectTheme(state);
  const lightTheme = selectLightTheme(state);
  const darkTheme = selectDarkTheme(state);
  const checkboxStyle = selectCheckboxStyle(state);
  const barOrientation = selectBarOrientation(state);
  const primaryView = selectPrimaryView(state);
  const showMoonPhase = selectShowMoonPhase(state);
  const calendarRange = selectCalendarRange(state);

  const stateRef = useRef(state);
  const themeInitializedRef = useRef(false);
  const uiInitializedRef = useRef(false);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  function useSettingsSetter<K extends keyof SettingsState>(
    key: K,
    actionCreator: (value: SettingsState[K]) => SettingsAction,
    after?: (value: SettingsState[K]) => void,
  ): Dispatch<SetStateAction<SettingsState[K]>> {
    return useCallback(
      (next) => {
        const value = resolveStateAction(next, stateRef.current[key]);
        dispatch(actionCreator(value));
        after?.(value);
      },
      [],
    );
  }

  const applyTheme = useCallback((next: ThemeName) => {
    dispatch(settingsActions.setTheme(next));
  }, []);

  const setCheckboxStyle = useSettingsSetter("checkboxStyle", settingsActions.setCheckboxStyle);
  const setBarOrientation = useSettingsSetter("barOrientation", settingsActions.setBarOrientation);
  const setPrimaryView = useSettingsSetter("primaryView", settingsActions.setPrimaryView);
  const setShowMoonPhase = useSettingsSetter("showMoonPhase", settingsActions.setShowMoonPhase);
  const setCalendarRange = useSettingsSetter("calendarRange", settingsActions.setCalendarRange);

  useEffect(() => {
    themeInitializedRef.current = true;
    uiInitializedRef.current = true;
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);

    const themeColor = resolveThemeColorFromCssVar(
      getComputedStyle(document.documentElement).getPropertyValue(
        "--color-theme-bg-secondary",
      ),
    );
    setThemeColorMetaContent(document, themeColor);

    try {
      localStorage.setItem("Agenda_theme", theme);
    } catch {
      // ignore localStorage failures
    }
  }, [theme]);

  const prefsRef = useRef({
    lightTheme,
    darkTheme,
    updatedAt: state.themePrefsUpdatedAt,
  });
  prefsRef.current = {
    lightTheme,
    darkTheme,
    updatedAt: state.themePrefsUpdatedAt,
  };

  const persistThemePrefs = useCallback((prefs: ThemePrefs) => {
    try {
      localStorage.setItem(THEME_PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // ignore localStorage failures
    }
    if (userId && themePrefsRemote.isAvailable()) {
      void themePrefsRemote.save(userId, prefs);
    }
  }, [userId]);

  const commitThemePrefs = useCallback(
    (selection: { lightTheme: ThemeName | null; darkTheme: ThemeName | null }) => {
      const prefs: ThemePrefs = {
        ...selection,
        updatedAt: new Date().toISOString(),
      };
      dispatch(settingsActions.setThemePrefs(prefs));
      persistThemePrefs(prefs);
    },
    [persistThemePrefs],
  );

  const toggleTheme = useCallback(
    (next: ThemeName) => {
      commitThemePrefs(
        toggleThemeSlot(
          {
            lightTheme: prefsRef.current.lightTheme,
            darkTheme: prefsRef.current.darkTheme,
          },
          next,
        ),
      );
    },
    [commitThemePrefs],
  );

  const clearThemePrefs = useCallback(() => {
    commitThemePrefs({ lightTheme: null, darkTheme: null });
  }, [commitThemePrefs]);

  // Preferências do tema vindas de outro dispositivo (última gravação vence).
  const syncedUserRef = useRef<string | null>(null);
  useEffect(() => {
    if (!userId || !themePrefsRemote.isAvailable()) {
      syncedUserRef.current = null;
      return;
    }
    if (syncedUserRef.current === userId) return;
    syncedUserRef.current = userId;

    let active = true;
    void themePrefsRemote.load(userId).then((remote) => {
      if (!active) return;
      const plan = resolveThemePrefsSync(prefsRef.current, remote);
      if (plan.shouldPush) {
        void themePrefsRemote.save(userId, plan.prefs);
        return;
      }
      if (
        plan.prefs.lightTheme !== prefsRef.current.lightTheme ||
        plan.prefs.darkTheme !== prefsRef.current.darkTheme ||
        plan.prefs.updatedAt !== prefsRef.current.updatedAt
      ) {
        dispatch(settingsActions.setThemePrefs(plan.prefs));
        try {
          localStorage.setItem(
            THEME_PREFS_STORAGE_KEY,
            JSON.stringify(plan.prefs),
          );
        } catch {
          // ignore localStorage failures
        }
      }
    });

    return () => {
      active = false;
    };
  }, [userId]);

  // O tema aplicado é sempre derivado do que o usuário escolheu: um slot só
  // fica fixo, os dois alternam com o sol.
  useEffect(() => {
    const applySelectedTheme = () => {
      const nextTheme = resolveThemeSelection({
        lightTheme: stateRef.current.lightTheme,
        darkTheme: stateRef.current.darkTheme,
      });
      if (nextTheme !== stateRef.current.theme) {
        applyTheme(nextTheme);
      }
    };

    applySelectedTheme();
    const intervalId = window.setInterval(applySelectedTheme, 60_000);
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") applySelectedTheme();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [applyTheme, lightTheme, darkTheme]);

  useEffect(() => {
    if (themeInitializedRef.current) {
      localStorage.setItem("Agenda_checkbox_style", checkboxStyle);
    }
  }, [checkboxStyle]);

  useEffect(() => {
    if (!uiInitializedRef.current) return;

    try {
      localStorage.setItem(
        UI_STORAGE_KEY,
        JSON.stringify({
          barOrientation,
          primaryView,
          showMoonPhase,
          calendarRange,
        }),
      );
    } catch (error) {
      console.warn("Failed to save UI settings to localStorage:", error);
    }
  }, [barOrientation, primaryView, showMoonPhase, calendarRange]);

  const value = useMemo<UiSettingsContextValue>(
    () => ({
      theme,
      lightTheme,
      darkTheme,
      toggleTheme,
      clearThemePrefs,
      checkboxStyle,
      setCheckboxStyle,
      barOrientation,
      setBarOrientation,
      primaryView,
      setPrimaryView,
      showMoonPhase,
      setShowMoonPhase,
      calendarRange,
      setCalendarRange,
    }),
    [
      theme,
      lightTheme,
      darkTheme,
      toggleTheme,
      clearThemePrefs,
      checkboxStyle,
      setCheckboxStyle,
      barOrientation,
      setBarOrientation,
      primaryView,
      setPrimaryView,
      showMoonPhase,
      setShowMoonPhase,
      calendarRange,
      setCalendarRange,
    ],
  );

  return (
    <UiSettingsContext.Provider value={value}>
      {children}
    </UiSettingsContext.Provider>
  );
}

export function useUiSettingsContext() {
  return assertUiSettingsContext(useContext(UiSettingsContext));
}
