import type { TagUsage } from "../domain/tagCatalog";
import { normalizeTag } from "../domain/tagCatalog";

export type TagsAction =
  | { type: "tags/setHistoricalUsage"; payload: TagUsage[] }
  | {
      type: "tags/recordRecentUsage";
      payload: { usage: TagUsage[] };
    }
  | { type: "tags/setActiveTag"; payload: string | null };

function toRecentUsage(labels: string[], usedAt: number): TagUsage[] {
  const usage = new Map<string, TagUsage>();

  for (const rawLabel of labels) {
    const label = String(rawLabel ?? "").trim().replace(/^#+/, "");
    const tag = normalizeTag(label);
    if (!tag || usage.has(tag)) continue;

    usage.set(tag, {
      tag,
      label,
      lastUsedAt: usedAt,
      count: 1,
    });
  }

  return Array.from(usage.values());
}

export const tagsActions = {
  setHistoricalUsage(usage: TagUsage[]): TagsAction {
    return { type: "tags/setHistoricalUsage", payload: usage };
  },
  recordRecentUsage(labels: string[], usedAt: number): TagsAction {
    return {
      type: "tags/recordRecentUsage",
      payload: { usage: toRecentUsage(labels, usedAt) },
    };
  },
  setActiveTag(tag: string | null): TagsAction {
    return { type: "tags/setActiveTag", payload: tag };
  },
};
