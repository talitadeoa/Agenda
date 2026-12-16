export const FEATURE_PROVIDER_ORDER = [
  "ui-settings",
  "day-mood",
  "mobile",
  "calendar",
  "routines",
  "metas",
  "backlog",
  "pages",
  "projects",
  "data-maintenance",
  "notes",
  "tags",
  "celebration",
] as const;

export const FEATURE_PROVIDER_DEPENDENCIES = {
  "ui-settings": [],
  "day-mood": ["ui-settings"],
  mobile: ["ui-settings"],
  calendar: [],
  routines: [],
  metas: [],
  backlog: [],
  pages: [],
  projects: [],
  "data-maintenance": ["routines", "backlog", "projects"],
  notes: ["calendar", "routines"],
  tags: ["notes", "backlog"],
  celebration: ["calendar", "notes", "backlog"],
} as const;

export type ProviderDependencyMap = Record<string, readonly string[]>;

export function areProviderDependenciesSatisfied(
  providerOrder: readonly string[],
  dependencyMap: ProviderDependencyMap,
): boolean {
  const positions = new Map<string, number>();

  for (let index = 0; index < providerOrder.length; index++) {
    positions.set(providerOrder[index], index);
  }

  for (const provider of providerOrder) {
    const providerPosition = positions.get(provider);
    if (providerPosition === undefined) return false;

    const dependencies = dependencyMap[provider] ?? [];
    for (const dependency of dependencies) {
      const dependencyPosition = positions.get(dependency);
      if (dependencyPosition === undefined) return false;
      if (dependencyPosition > providerPosition) return false;
    }
  }

  return true;
}
