import type { ComponentProps } from "react";
import { DesktopShell, MobileShell } from "~/layouts";

type DesktopShellProps = ComponentProps<typeof DesktopShell>;
type MobileShellProps = ComponentProps<typeof MobileShell>;

interface AgendaWorkspaceProps {
  isMobile: boolean;
  desktopProps: DesktopShellProps;
  mobileProps: MobileShellProps;
}

export function AgendaWorkspace({
  isMobile,
  desktopProps,
  mobileProps,
}: AgendaWorkspaceProps) {
  return isMobile ? <MobileShell {...mobileProps} /> : <DesktopShell {...desktopProps} />;
}
