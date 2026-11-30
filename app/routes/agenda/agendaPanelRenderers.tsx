import type { ComponentProps } from "react";
import { AgendaBacklogList } from "./AgendaBacklogList";
import { AgendaCalendarContent } from "./AgendaCalendarContent";
import { AgendaNotesContent } from "./AgendaNotesContent";

export type AgendaCalendarPanelProps = ComponentProps<typeof AgendaCalendarContent>;
export type AgendaNotesPanelProps = ComponentProps<typeof AgendaNotesContent>;
export type AgendaBacklogPanelProps = ComponentProps<typeof AgendaBacklogList>;

export function renderAgendaCalendarPanel(props: AgendaCalendarPanelProps) {
  return <AgendaCalendarContent {...props} />;
}

export function renderAgendaNotesPanel(props: AgendaNotesPanelProps) {
  return <AgendaNotesContent {...props} />;
}

export function renderAgendaBacklogPanel(props: AgendaBacklogPanelProps) {
  return <AgendaBacklogList {...props} />;
}
