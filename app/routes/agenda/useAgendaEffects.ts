import { useEffect } from "react";
import type { AgendaTab, PrimaryView } from "@shared/types";

type AddNoteFn = (afterId?: string, isCheckbox?: boolean) => Promise<string | null>;

interface MobileUiApi {
  resetMobileSheets: () => void;
  closeMobileMenu: () => void;
  closeMobileCalendar: () => void;
  closeMobileWeek: () => void;
  resetPageSheet: () => void;
}

function getAgendaTitle(selectedDateStr: string, isAuthenticated: boolean, displayName: string | null) {
  const titleParts = ["Agenda"];

  if (isAuthenticated && displayName) {
    titleParts.push(`de ${displayName}`);
  }

  const [year, month, day] = selectedDateStr.split("-");
  titleParts.push(`- ${day}/${month}/${year.slice(2)}`);

  return titleParts.join(" ");
}

function buildLunarPrefetchDates(selectedDate: Date): string[] {
  const year = selectedDate.getFullYear();
  const month = selectedDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const pad = (n: number) => String(n).padStart(2, "0");

  const monthStr = pad(month + 1);
  const dates: string[] = [];

  for (let day = 1; day <= daysInMonth; day++) {
    dates.push(`${year}-${monthStr}-${pad(day)}`);
  }

  const nextMonth = new Date(year, month + 1, 1);
  const nextYear = nextMonth.getFullYear();
  const nextMonthStr = pad(nextMonth.getMonth() + 1);
  const nextDays = new Date(nextYear, nextMonth.getMonth() + 1, 0).getDate();

  for (let day = 1; day <= nextDays; day++) {
    dates.push(`${nextYear}-${nextMonthStr}-${pad(day)}`);
  }

  return dates;
}

export function useAgendaClock(setCurrentTime: (date: Date) => void) {
  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(interval);
  }, [setCurrentTime]);
}

export function useAgendaDocumentTitle(
  selectedDateStr: string,
  isAuthenticated: boolean,
  displayName: string | null,
) {
  useEffect(() => {
    document.title = getAgendaTitle(selectedDateStr, isAuthenticated, displayName);
  }, [selectedDateStr, isAuthenticated, displayName]);
}

export function useAgendaKeyboardShortcuts(addNote: AddNoteFn, navigateDays: (days: number) => void) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
        event.preventDefault();
        void addNote(undefined, !event.shiftKey);
      }

      if (event.altKey && event.key === "ArrowLeft") {
        event.preventDefault();
        navigateDays(-1);
      }

      if (event.altKey && event.key === "ArrowRight") {
        event.preventDefault();
        navigateDays(1);
      }

      if ((event.metaKey || event.ctrlKey) && event.key === "k") {
        event.preventDefault();
        document.getElementById("searchInput")?.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [addNote, navigateDays]);
}

export function useAgendaLunarPrefetch(
  calendarMode: "classic" | "lunar",
  selectedDate: Date,
  ensureLunarDates: (dates: string[]) => void,
) {
  useEffect(() => {
    if (calendarMode !== "lunar") return;
    ensureLunarDates(buildLunarPrefetchDates(selectedDate));
  }, [calendarMode, selectedDate, ensureLunarDates]);
}

export function useAgendaMobileUiSync(
  activeTab: AgendaTab,
  primaryView: PrimaryView,
  mobile: MobileUiApi,
) {
  useEffect(() => {
    if (activeTab !== "calendar") {
      mobile.resetMobileSheets();
      return;
    }

    if (primaryView === "calendar") {
      mobile.closeMobileMenu();
      mobile.closeMobileCalendar();
      mobile.closeMobileWeek();
    }
  }, [activeTab, primaryView]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (activeTab !== "pages") {
      mobile.resetPageSheet();
    }
  }, [activeTab]); // eslint-disable-line react-hooks/exhaustive-deps
}
