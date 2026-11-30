interface AgendaDerivedCollectionsInput<TNote, TBacklog> {
  searchQuery: string;
  filterNotes: (query: string) => TNote[];
  filterBacklog: (query: string) => TBacklog[];
  getProgress: () => {
    completedCount: number;
    totalCheckboxes: number;
  };
}

export function createAgendaDerivedCollections<TNote, TBacklog>({
  searchQuery,
  filterNotes,
  filterBacklog,
  getProgress,
}: AgendaDerivedCollectionsInput<TNote, TBacklog>) {
  const filteredNotes = filterNotes(searchQuery);
  const filteredBacklog = filterBacklog(searchQuery);
  const { completedCount, totalCheckboxes } = getProgress();

  return {
    filteredNotes,
    filteredBacklog,
    completedCount,
    totalCheckboxes,
  };
}

