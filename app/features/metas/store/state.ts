import type { Meta } from "@shared/types";

export interface MetasState {
  metas: Meta[];
}

export const initialMetasState: MetasState = {
  metas: [],
};
