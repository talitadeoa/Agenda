import test from "node:test";
import assert from "node:assert/strict";

import {
  isRoutineMaterializationDay,
  isRoutineSyncDay,
} from "../app/features/notes/domain/routineOccurrencePolicy.ts";

const TODAY = "2026-11-23";

test("rotina só materializa ocorrência no dia corrente", () => {
  assert.equal(
    isRoutineMaterializationDay({ currentDate: TODAY, today: TODAY }),
    true,
  );
  assert.equal(
    isRoutineMaterializationDay({ currentDate: "2026-11-22", today: TODAY }),
    false,
  );
  assert.equal(
    isRoutineMaterializationDay({ currentDate: "2026-11-24", today: TODAY }),
    false,
  );
  assert.equal(
    isRoutineMaterializationDay({ currentDate: "2027-06-01", today: TODAY }),
    false,
  );
});

test("sincronização de template também só roda no dia corrente", () => {
  assert.equal(isRoutineSyncDay({ currentDate: TODAY, today: TODAY }), true);
  assert.equal(
    isRoutineSyncDay({ currentDate: "2026-11-21", today: TODAY }),
    false,
  );
  assert.equal(
    isRoutineSyncDay({ currentDate: "2026-11-30", today: TODAY }),
    false,
  );
});
