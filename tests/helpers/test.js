import test from "node:test";

export function testGroup(title, cases) {
  test(title, async (t) => {
    const failures = [];

    for (const [name, fn] of cases) {
      try {
        await fn(t);
      } catch (error) {
        failures.push({ name, error });
      }
    }

    if (failures.length === 1) {
      const [{ name, error }] = failures;
      if (error instanceof Error) {
        error.message = `[${name}] ${error.message}`;
      }
      throw error;
    }

    if (failures.length > 1) {
      const details = failures
        .map(
          ({ name, error }) =>
            `[${name}] ${error instanceof Error ? error.message : String(error)}`,
        )
        .join("\n");
      throw new Error(`${failures.length} casos falharam:\n${details}`);
    }
  });
}
