import { StatisticsView } from "~/components/StatisticsView";
import {
  StandaloneFeatureProviders,
  StandaloneShell,
  useStandaloneBack,
} from "./StandaloneShell";

export function meta() {
  return [
    { title: "Agenda - Estatísticas" },
    {
      name: "description",
      content: "Estatísticas de tarefas concluídas e rotinas da sua agenda",
    },
  ];
}

export default function EstatisticasRoute() {
  const handleBack = useStandaloneBack();

  return (
    <StandaloneFeatureProviders>
      <StandaloneShell>
        <StatisticsView onBack={handleBack} />
      </StandaloneShell>
    </StandaloneFeatureProviders>
  );
}
