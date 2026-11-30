export function filterByText<T extends { text: string }>(
  items: T[],
  searchQuery: string,
): T[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();
  if (!normalizedQuery) return items;
  return items.filter((item) =>
    item.text.toLowerCase().includes(normalizedQuery),
  );
}
