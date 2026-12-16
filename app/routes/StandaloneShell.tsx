import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "react-router";
import type { AgendaTab } from "@shared/types";
import { formatDateForURL } from "@shared/utils/dateUtils";
import { isMobileViewport } from "@shared/utils/viewport";
import { resolveHomePath } from "./agenda/navigation";
import { AutoHideBar, Header, VerticalNav } from "~/components";
import { useAutoHideBarPreference } from "@shared/hooks";
import { MobileProvider, useMobileUI } from "@features/mobile";
import { UiSettingsProvider, useUiSettings } from "@features/settings";
import { DayMoodProvider } from "@features/dayMood";
import { FeatureRuntimeProvider } from "@features/providers/FeatureRuntime";

interface StandaloneShellProps {
  children: ReactNode;
}

/**
 * Casca das rotas top-level fora da agenda (Estatísticas, Lunações, Painel):
 * a mesma navegação da agenda, mas ativa apenas no desktop (no mobile essas
 * telas ocupam a página inteira, sem drawer). A data da agenda não existe
 * nessas rotas — "voltar para a agenda" é sempre o dia de hoje.
 */
function StandaloneShell({ children }: StandaloneShellProps) {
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
      if (tab === "pages") {
        navigate("/paginas");
        return;
      }
      if (tab === "projects") {
        navigate("/projetos");
        return;
      }
      navigate(`/${formatDateForURL(new Date())}`);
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

/** Providers comuns às páginas standalone: tema, humor, mobile e feedback. */
export function StandaloneFeatureProviders({
  children,
}: StandaloneShellProps) {
  return (
    <FeatureRuntimeProvider>
      <UiSettingsProvider>
        <DayMoodProvider>
          <MobileProvider>{children}</MobileProvider>
        </DayMoodProvider>
      </UiSettingsProvider>
    </FeatureRuntimeProvider>
  );
}

/** Volta para a tela anterior; sem histórico, cai no dia de hoje da agenda. */
export function useStandaloneBack() {
  const navigate = useNavigate();

  return useCallback(() => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      navigate(-1);
      return;
    }
    navigate(
      resolveHomePath({
        isMobile: isMobileViewport(),
        todayStr: formatDateForURL(new Date()),
      }),
    );
  }, [navigate]);
}

export { StandaloneShell };
