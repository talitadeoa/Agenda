import { AgendaContent } from "./agenda/AgendaContent";

export function meta() {
  return [
    { title: "Agenda - Projetos" },
    { name: "description", content: "Projetos com objetivos e tarefas" },
  ];
}

export default function ProjectsRoute() {
  return <AgendaContent activeTab="projects" />;
}
