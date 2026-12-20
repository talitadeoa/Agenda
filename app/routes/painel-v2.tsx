import {
  StandaloneFeatureProviders,
  StandaloneShell,
} from "./StandaloneShell";
import { PainelView } from "./painel/PainelView";
import {
  PanelDataProviders,
  usePanelToday,
} from "./painel/PanelRouteProviders";

export function meta() {
  return [
    { title: "Agenda de Usuário" },
    {
      name: "description",
      content: "Painel v2 em vidro: central de organização do dia com cards padronizados",
    },
  ];
}

export default function PainelV2Route() {
  const today = usePanelToday();

  return (
    <StandaloneFeatureProviders>
      <StandaloneShell>
        <PanelDataProviders key={today.toDateString()}>
          <PainelView today={today} variant="v2" />
        </PanelDataProviders>
      </StandaloneShell>
    </StandaloneFeatureProviders>
  );
}
