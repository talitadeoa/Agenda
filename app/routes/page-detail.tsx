import { useParams } from "react-router";
import { AgendaContent } from "./agenda/AgendaContent";

export function meta() {
  return [
    { title: "Agenda - Página" },
    { name: "description", content: "Editor de página da Agenda" },
  ];
}

export default function PageDetailRoute() {
  const { pageId } = useParams();
  return <AgendaContent activeTab="pages" routePageId={pageId ?? null} />;
}
