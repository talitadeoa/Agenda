import type { ComponentProps } from "react";
import { BacklogSheet } from "./BacklogSheet";
import { CalendarSheet } from "./CalendarSheet";
import { MobileDrawer } from "./MobileDrawer";
import { PagesSheet } from "./PagesSheet";
import { WeekSheet } from "./WeekSheet";

type CalendarSurfaceProps = ComponentProps<typeof CalendarSheet>;
type BacklogSurfaceProps = ComponentProps<typeof BacklogSheet>;
type WeekSurfaceProps = ComponentProps<typeof WeekSheet>;

export interface SurfaceHostProps {
  /** Only modal triggers that cannot come from context */
  drawerActions: {
    onOpenRoutines: () => void;
    onOpenMetas: () => void;
    searchQuery: string;
    onSearchChange: (query: string) => void;
  };
  calendar: CalendarSurfaceProps;
  week: WeekSurfaceProps;
  backlog: BacklogSurfaceProps;
  pages: {
    onBack?: () => void;
    onSelectPageFromSheet: (id: string) => void;
    searchQuery: string;
    onSearchChange: (query: string) => void;
  };
}

export function SurfaceHost({
  drawerActions,
  calendar,
  week,
  backlog,
  pages,
}: SurfaceHostProps) {
  return (
    <div className="mobile-surface-host" aria-live="polite">
      <MobileDrawer {...drawerActions} />
      <CalendarSheet {...calendar}>{calendar.children}</CalendarSheet>
      <WeekSheet {...week} />
      <BacklogSheet {...backlog}>{backlog.children}</BacklogSheet>
      <PagesSheet {...pages} />
    </div>
  );
}
