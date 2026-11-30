import type { Route } from "./+types/Agenda";
import { useCelebration } from "@features/index";
import { Celebration } from "~/components";
import { AgendaContent } from "./agenda/AgendaContent";

export function meta({ params }: Route.MetaArgs) {
  return [
    { title: `Agenda - ${params.date}` },
    { name: "description", content: "Aplicativo de Planejador Diário" },
  ];
}

/**
 * A celebração pertence ao dia: só a rota da agenda a renderiza. Páginas não
 * montam esse overlay.
 */
function DayCelebration() {
  const { celebrationTrigger, celebrationLabel, claimCelebration } =
    useCelebration();

  return (
    <Celebration
      trigger={celebrationTrigger}
      label={celebrationLabel}
      claim={claimCelebration}
    />
  );
}

export default function Agenda() {
  return (
    <>
      <DayCelebration />
      <AgendaContent activeTab="calendar" />
    </>
  );
}
