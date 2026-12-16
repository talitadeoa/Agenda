import { useParams } from "react-router";
import { AgendaContent } from "./agenda/AgendaContent";

export function meta() {
  return [
    { title: "Agenda - Projeto" },
    { name: "description", content: "Tarefas do projeto" },
  ];
}

export default function ProjectDetailRoute() {
  const { projectId } = useParams();
  return (
    <AgendaContent activeTab="projects" routeProjectId={projectId ?? null} />
  );
}
