import { useEffect, useState } from "react";
import { CalendarProvider } from "@features/calendar";
import { RoutinesProvider } from "@features/routines";
import { BacklogProvider } from "@features/backlog";
import { PagesProvider } from "@features/pages";
import { ProjectsProvider } from "@features/projects";
import { CelebrationProvider } from "@features/celebration";
import { NotesFeatureProvider } from "@features/providers/FeatureProviders";
import {
  StandaloneFeatureProviders,
  StandaloneShell,
  useStandaloneBack,
} from "./StandaloneShell";
import { PainelView } from "./painel/PainelView";

export function meta() {
  return [
    { title: "Agenda - Painel" },
    {
      name: "description",
      content: "Central de organização do dia: rotinas, tarefas, pendências, projetos, humor e páginas fixadas",
    },
  ];
}

/**
 * O painel lê os mesmos stores da agenda (não é um retrato de banco): por isso
 * monta a pilha de dados na mesma ordem do `FeatureProviders`, incluindo o
 * `NotesFeatureProvider` — com a data resolvida para hoje, já que `/painel`
 * não tem `:date`. Assim os números batem com a visão do dia por construção.
 */
function PainelDataProviders({ children }: { children: React.ReactNode }) {
  return (
    <CalendarProvider>
      <RoutinesProvider>
        <BacklogProvider>
          <PagesProvider>
            <ProjectsProvider>
              <NotesFeatureProvider>
                <CelebrationProvider>{children}</CelebrationProvider>
              </NotesFeatureProvider>
            </ProjectsProvider>
          </PagesProvider>
        </BacklogProvider>
      </RoutinesProvider>
    </CalendarProvider>
  );
}

/**
 * Painel deixado aberto atravessa a meia-noite: o "hoje" da tela precisa
 * virar o dia novo junto com o do `CalendarProvider` (que também remonta o
 * `NotesProvider` com a data nova).
 */
function useToday(): Date {
  const [today, setToday] = useState(() => new Date());

  useEffect(() => {
    const interval = window.setInterval(() => {
      setToday((current) => {
        const next = new Date();
        return current.toDateString() === next.toDateString() ? current : next;
      });
    }, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  return today;
}

export default function PainelRoute() {
  const handleBack = useStandaloneBack();
  const today = useToday();

  // `useToday` recria o objeto de data a cada minutagem só quando o dia muda;
  // a chave abaixo acompanha o dia para o NotesProvider recarregar.
  return (
    <StandaloneFeatureProviders>
      <StandaloneShell>
        <PainelDataProviders key={today.toDateString()}>
          <PainelView today={today} onBack={handleBack} />
        </PainelDataProviders>
      </StandaloneShell>
    </StandaloneFeatureProviders>
  );
}
