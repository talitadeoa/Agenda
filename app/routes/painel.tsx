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
      content: "Painel principal em vidro: central de organização do dia com rotinas, tarefas, pendências, projetos, humor e páginas fixadas",
    },
  ];
}

export default function PainelRoute() {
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
