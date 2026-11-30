import type { DesktopShellProps } from "~/layouts/desktop/DesktopShell";
import type { MobileShellProps } from "~/layouts/mobile/MobileShell";

type DesktopWorkspaceProps = DesktopShellProps;
type MobileWorkspaceProps = MobileShellProps;
type MobileCalendarViewBaseProps = Omit<
  MobileWorkspaceProps["calendarViewProps"],
  "showBacklogCard"
>;

interface CreateMobileWorkspacePropsParams
  extends Omit<MobileWorkspaceProps, "calendarViewProps" | "selectedPageTitle"> {
  calendarViewBaseProps: MobileCalendarViewBaseProps;
  /**
   * Semana em lista/time blocking no mobile: sem estes props o `CalendarView`
   * cai no modo mês e não tem como alternar a visualização semanal.
   */
  calendarWeekProps?: Partial<MobileWorkspaceProps["calendarViewProps"]>;
  selectedPageTitle?: string | null;
}

export function createDesktopWorkspaceProps(
  params: DesktopWorkspaceProps,
): DesktopWorkspaceProps {
  return {
    ...params,
  };
}

export function createMobileWorkspaceProps({
  calendarViewBaseProps,
  calendarWeekProps,
  selectedPageTitle,
  ...rest
}: CreateMobileWorkspacePropsParams): MobileWorkspaceProps {
  return {
    ...rest,
    calendarViewProps: {
      ...calendarViewBaseProps,
      ...calendarWeekProps,
      includeRoutinePreviews: true,
      showBacklogCard: false,
    },
    selectedPageTitle: selectedPageTitle || "Selecionar página",
  };
}
