import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useReducer,
  type ReactNode,
} from "react";
import { useNavigate, useParams } from "react-router";
import { computeLunarDay, computeLunarMonth } from "@api/lunar";
import type { LunarDayInfo } from "@shared/types";
import { formatDateForURL } from "@shared/utils/dateUtils";
import { calendarActions } from "./actions";
import {
  resolveSelectedDateState,
  shiftDateByDays,
} from "./dateNavigationService";
import { createLunarCache } from "./lunarCache";
import { calendarReducer } from "./reducer";
import { selectLunarData } from "./selectors";
import { initialCalendarState } from "./state";

const lunarCache = createLunarCache({
  computeMonth: computeLunarMonth,
  computeDay: computeLunarDay,
});

export const getLunarDay = lunarCache.getLunarDay;
export const getLunarDays = lunarCache.getLunarDays;

export interface DateNavigationValue {
  dateParam: string;
  selectedDate: Date;
  selectedDateStr: string;
  navigateToDate: (newDate: Date) => void;
  navigateDays: (days: number) => void;
  goToToday: () => void;
}

export interface LunarDataValue {
  lunarData: Record<string, LunarDayInfo>;
  ensureDates: (dateStrings: string[]) => void;
}

export interface CalendarProviderProps {
  children: ReactNode;
}

export interface CalendarContextValue {
  dateNavigation: DateNavigationValue;
  lunarDataState: LunarDataValue;
}

const CalendarContext = createContext<CalendarContextValue | undefined>(
  undefined,
);

export function CalendarProvider({ children }: CalendarProviderProps) {
  const { date } = useParams();
  const navigate = useNavigate();
  const { selectedDateStr, selectedDate } = resolveSelectedDateState({
    dateParam: date,
  });

  const navigateToDate = useCallback(
    (newDate: Date) => {
      navigate(`/${formatDateForURL(newDate)}`);
    },
    [navigate],
  );

  const navigateDays = useCallback(
    (days: number) => {
      navigateToDate(shiftDateByDays(selectedDate, days));
    },
    [selectedDate, navigateToDate],
  );

  const goToToday = useCallback(() => {
    navigateToDate(new Date());
  }, [navigateToDate]);

  const dateNavigation = useMemo<DateNavigationValue>(
    () => ({
      dateParam: selectedDateStr,
      selectedDate,
      selectedDateStr,
      navigateToDate,
      navigateDays,
      goToToday,
    }),
    [selectedDateStr, selectedDate, navigateToDate, navigateDays, goToToday],
  );

  const [state, dispatch] = useReducer(calendarReducer, initialCalendarState);
  const lunarData = selectLunarData(state);

  const ensureDates = useCallback((dateStrings: string[]) => {
    const fresh = getLunarDays(dateStrings);

    dispatch(calendarActions.mergeMissingLunarData(fresh));
  }, []);

  const lunarDataState = useMemo<LunarDataValue>(
    () => ({
      lunarData,
      ensureDates,
    }),
    [lunarData, ensureDates],
  );

  const value = useMemo<CalendarContextValue>(
    () => ({
      dateNavigation,
      lunarDataState,
    }),
    [dateNavigation, lunarDataState],
  );

  return (
    <CalendarContext.Provider value={value}>{children}</CalendarContext.Provider>
  );
}

export function useCalendarContext() {
  const context = useContext(CalendarContext);
  if (!context) {
    throw new Error("Calendar hooks must be used within a CalendarProvider");
  }
  return context;
}
