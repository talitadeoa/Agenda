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
   *
   * Só são repassados `weekDates` e o conteúdo dos dias; a **escala**
   * (`calendarRange`) do desktop é descartada de propósito. O mobile tem estado
   * próprio (`mobileWeekOpen`/`mobileWeekLayout` na folha da semana) e herdar
   * `"week"` fazia a grade semanal renderizar espremida em 390px — cabeçalho
   * em três linhas, botões sobrepostos e texto vertical.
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
  // A escala do desktop não vale no mobile: a tela do dia é o ponto de entrada.
  // `weekDates`/`weekNotesByDate` continuam indo para a folha da semana, mas
  // sem `calendarRange` o `CalendarView` não entra no modo semana.
  const {
    calendarRange: _desktopCalendarRange,
    onCalendarRangeChange: _onCalendarRangeChange,
    ...mobileWeekProps
  } = calendarWeekProps ?? {};

  return {
    ...rest,
    calendarViewProps: {
      ...calendarViewBaseProps,
      ...mobileWeekProps,
      calendarRange: "month",
      includeRoutinePreviews: true,
      showBacklogCard: false,
    },
    selectedPageTitle: selectedPageTitle || "Selecionar página",
  };
}
