import type { ReactNode } from "react";

interface BuildAgendaPanelsParams<
  CalendarProps,
  NotesProps,
  BacklogProps,
  CalendarNode = ReactNode,
  NotesNode = ReactNode,
  BacklogNode = ReactNode,
> {
  calendarProps: CalendarProps;
  notesProps: NotesProps;
  backlogProps: BacklogProps;
  renderCalendar: (props: CalendarProps) => CalendarNode;
  renderNotes: (props: NotesProps) => NotesNode;
  renderBacklog: (props: BacklogProps) => BacklogNode;
}

export function buildAgendaPanels<
  CalendarProps,
  NotesProps,
  BacklogProps,
  CalendarNode = ReactNode,
  NotesNode = ReactNode,
  BacklogNode = ReactNode,
>({
  calendarProps,
  notesProps,
  backlogProps,
  renderCalendar,
  renderNotes,
  renderBacklog,
}: BuildAgendaPanelsParams<
  CalendarProps,
  NotesProps,
  BacklogProps,
  CalendarNode,
  NotesNode,
  BacklogNode
>) {
  return {
    calendarContent: renderCalendar(calendarProps),
    notesContent: renderNotes(notesProps),
    backlogList: renderBacklog(backlogProps),
  };
}
