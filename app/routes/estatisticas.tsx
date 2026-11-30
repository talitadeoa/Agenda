import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "react-router";
import type { AgendaTab } from "@shared/types";
import { formatDateForURL } from "@shared/utils/dateUtils";
import { AutoHideBar, Header, VerticalNav } from "~/components";
import { useAutoHideBarPreference } from "@shared/hooks";
import { StatisticsView } from "~/components/StatisticsView";
import { MobileProvider, useMobileUI } from "@features/mobile";
import { UiSettingsProvider, useUiSettings } from "@features/settings";
import { DayMoodProvider } from "@features/dayMood";
import { FeatureRuntimeProvider } from "@features/providers/FeatureRuntime";

export function meta() {
  return [
    { title: "Agenda - Estatísticas" },
    {
      name: "description",
      content: "Estatísticas de tarefas concluídas e rotinas da sua agenda",
    },
  ];
}

function StatisticsShell({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const { isMobile } = useMobileUI();
  const { barOrientation } = useUiSettings();
  const { autoHideBar } = useAutoHideBarPreference();
  const [currentTime, setCurrentTime] = useState(() => new Date());
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(interval);
  }, []);

  const handleTabChange = useCallback(
    (tab: AgendaTab) => {
      navigate(tab === "pages" ? "/paginas" : `/${formatDateForURL(new Date())}`);
    },
    [navigate],
  );

  const navProps = {
    activeTab: null,
    onTabChange: handleTabChange,
    currentTime,
    searchQuery,
    onSearchChange: setSearchQuery,
  };

  if (isMobile) {
    return (
      <div className="layout layout-mobile">
        <div className="layout-content">{children}</div>
      </div>
    );
  }

  const isVertical = barOrientation === "vertical";

  return (
    <div className={`layout layout-desktop ${isVertical ? "layout-vertical" : ""}`}>
      {isVertical && (
        <AutoHideBar orientation="vertical" enabled={autoHideBar}>
          <VerticalNav {...navProps} />
        </AutoHideBar>
      )}
      <div className="layout-content">
        {!isVertical && (
          <AutoHideBar orientation="horizontal" enabled={autoHideBar}>
            <Header {...navProps} />
          </AutoHideBar>
        )}
        {children}
      </div>
    </div>
  );
}

export default function EstatisticasRoute() {
  const navigate = useNavigate();

  const handleBack = useCallback(() => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      navigate(-1);
      return;
    }
    navigate(`/${formatDateForURL(new Date())}`);
  }, [navigate]);

  return (
    <FeatureRuntimeProvider>
      <UiSettingsProvider>
        <DayMoodProvider>
          <MobileProvider>
            <StatisticsShell>
              <StatisticsView onBack={handleBack} />
            </StatisticsShell>
          </MobileProvider>
        </DayMoodProvider>
      </UiSettingsProvider>
    </FeatureRuntimeProvider>
  );
}
