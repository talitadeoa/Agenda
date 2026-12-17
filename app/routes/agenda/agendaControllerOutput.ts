interface AgendaControllerOutputParams<
  TSharedNavProps,
  TDesktopWorkspaceProps,
  TMobileWorkspaceProps,
  TRoutinesModalProps,
> {
  layoutClasses: string;
  isVerticalLayout: boolean;
  autoHideBar: boolean;
  sharedNavProps: TSharedNavProps;
  isMobile: boolean;
  desktopWorkspaceProps: TDesktopWorkspaceProps;
  mobileWorkspaceProps: TMobileWorkspaceProps;
  celebrationTrigger: number;
  celebrationLabel: string | null;
  showRoutinesModal: boolean;
  routinesModalProps: TRoutinesModalProps;
}

export function createAgendaControllerOutput<
  TSharedNavProps,
  TDesktopWorkspaceProps,
  TMobileWorkspaceProps,
  TRoutinesModalProps,
>({
  autoHideBar,
  ...rest
}: AgendaControllerOutputParams<
  TSharedNavProps,
  TDesktopWorkspaceProps,
  TMobileWorkspaceProps,
  TRoutinesModalProps
>) {
  return {
    ...rest,
    autoHideBar,
    showVerticalNav: rest.isVerticalLayout,
  };
}
