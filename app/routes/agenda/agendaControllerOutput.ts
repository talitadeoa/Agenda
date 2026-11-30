interface AgendaControllerOutputParams<
  TSharedNavProps,
  TDesktopWorkspaceProps,
  TMobileWorkspaceProps,
  TRoutinesModalProps,
  TMetasModalProps,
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
  showMetasModal: boolean;
  metasModalProps: TMetasModalProps;
}

export function createAgendaControllerOutput<
  TSharedNavProps,
  TDesktopWorkspaceProps,
  TMobileWorkspaceProps,
  TRoutinesModalProps,
  TMetasModalProps,
>({
  autoHideBar,
  ...rest
}: AgendaControllerOutputParams<
  TSharedNavProps,
  TDesktopWorkspaceProps,
  TMobileWorkspaceProps,
  TRoutinesModalProps,
  TMetasModalProps
>) {
  return {
    ...rest,
    autoHideBar,
    showVerticalNav: rest.isVerticalLayout,
  };
}
