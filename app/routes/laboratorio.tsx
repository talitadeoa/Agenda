import { UiLabView } from "~/components/UiLabView";
import {
  StandaloneFeatureProviders,
  StandaloneShell,
} from "./StandaloneShell";

export function meta() {
  return [
    { title: "Agenda - Laboratório de UI" },
    {
      name: "description",
      content:
        "Bancada temporária de vidro fosco: testa efeitos de UI adaptados aos tokens do tema",
    },
  ];
}

export default function LaboratorioRoute() {
  return (
    <StandaloneFeatureProviders>
      <StandaloneShell>
        <UiLabView />
      </StandaloneShell>
    </StandaloneFeatureProviders>
  );
}
