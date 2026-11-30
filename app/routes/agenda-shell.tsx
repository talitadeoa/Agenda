import { Outlet } from "react-router";
import { FeatureProviders } from "@features/index";

export default function AgendaShell() {
  return (
    <FeatureProviders>
      <Outlet />
    </FeatureProviders>
  );
}
