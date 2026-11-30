import { AgendaContent } from "./agenda/AgendaContent";

export function meta() {
  return [
    { title: "Agenda - Páginas" },
    { name: "description", content: "Área de páginas da Agenda" },
  ];
}

export default function PagesRoute() {
  return <AgendaContent activeTab="pages" />;
}
