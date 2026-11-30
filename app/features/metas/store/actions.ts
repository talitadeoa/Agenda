import type { Meta } from "@shared/types";

export type MetasAction = { type: "metas/set"; payload: Meta[] };

export const metasActions = {
  setMetas(metas: Meta[]): MetasAction {
    return { type: "metas/set", payload: metas };
  },
};
