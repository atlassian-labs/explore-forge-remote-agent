import assert from "node:assert/strict";
import test from "node:test";

import type { ProblemDetails, Result } from "@forge-ahead/errors";

import {
  CONFIGURATION_STATES,
  type Configuration,
  DEFAULT_CONFIGURATION,
  lozengeAppearanceFor,
  parseConfiguration,
  reachableStates,
  validateConfiguration,
} from "../src/configuration-state";

test("offers all four configuration states", () => {
  assert.deepEqual(
    [...CONFIGURATION_STATES],
    [
      "NEVER_CONFIGURED",
      "NOT_CONFIGURED",
      "CONFIGURED",
      "CONFIGURED_WITH_WARNINGS",
    ],
  );
});

test("starts as NEVER_CONFIGURED", () => {
  assert.deepEqual(DEFAULT_CONFIGURATION, {
    state: "NEVER_CONFIGURED",
  });
});

test("a never-configured agent can only become configured", () => {
  assert.deepEqual(reachableStates("NEVER_CONFIGURED"), [
    "CONFIGURED",
    "CONFIGURED_WITH_WARNINGS",
  ]);
});

test("a configured agent can never return to NEVER_CONFIGURED", () => {
  for (const from of [
    "NOT_CONFIGURED",
    "CONFIGURED",
    "CONFIGURED_WITH_WARNINGS",
  ] as const) {
    assert.deepEqual(reachableStates(from), [
      "NOT_CONFIGURED",
      "CONFIGURED",
      "CONFIGURED_WITH_WARNINGS",
    ]);
  }
});

function configurationOf(result: Result<Configuration, ProblemDetails>) {
  if (result.isErr()) return assert.fail(result.error.detail);
  return result.value;
}

function problemOf(result: Result<Configuration, ProblemDetails>) {
  if (result.isOk()) return assert.fail("expected a problem");
  return result.error;
}

test("accepts a valid change", () => {
  assert.deepEqual(
    configurationOf(
      validateConfiguration("NEVER_CONFIGURED", {
        state: "CONFIGURED_WITH_WARNINGS",
      }),
    ),
    {
      state: "CONFIGURED_WITH_WARNINGS",
    },
  );
});

test("rejects NOT_CONFIGURED before the first setup", () => {
  const problem = problemOf(
    validateConfiguration("NEVER_CONFIGURED", {
      state: "NOT_CONFIGURED",
    }),
  );
  assert.equal(problem.status, 400);
  assert.equal(
    problem.detail,
    "Cannot change from NEVER_CONFIGURED to NOT_CONFIGURED.",
  );
});

test("never accepts NEVER_CONFIGURED, which only Atlassian sets", () => {
  for (const current of CONFIGURATION_STATES) {
    const problem = problemOf(
      validateConfiguration(current, {
        state: "NEVER_CONFIGURED",
      }),
    );
    assert.equal(
      problem.detail,
      "NEVER_CONFIGURED is set by Atlassian and cannot be reported.",
    );
  }
});

test("rejects an unknown state", () => {
  const problem = problemOf(
    validateConfiguration("CONFIGURED", {
      state: "BROKEN",
    }),
  );
  assert.equal(problem.detail, "Unknown state: BROKEN.");
});

test("rejects input that is not a configuration", () => {
  for (const input of [null, "CONFIGURED", {}]) {
    assert.equal(
      problemOf(validateConfiguration("CONFIGURED", input)).detail,
      "Configuration must have a state.",
    );
  }
});

test("parses a stored configuration in any state", () => {
  for (const stored of [
    { state: "NEVER_CONFIGURED" },
    { state: "NOT_CONFIGURED" },
    { state: "CONFIGURED" },
    { state: "CONFIGURED_WITH_WARNINGS" },
  ]) {
    assert.deepEqual(configurationOf(parseConfiguration(stored)), stored);
  }
});

test("reports a stored value that is not valid", () => {
  for (const stored of [
    undefined,
    null,
    "CONFIGURED",
    {},
    { state: "BROKEN" },
  ]) {
    assert.equal(
      problemOf(parseConfiguration(stored)).detail,
      "The stored configuration has no known state.",
    );
  }
});

test("ignores fields sent by an older page", () => {
  const result = validateConfiguration("CONFIGURED", {
    state: "NOT_CONFIGURED",
    reasons: ["MISSING_CREDENTIALS"],
    details: "API key expired",
  });
  assert.deepEqual(configurationOf(result), { state: "NOT_CONFIGURED" });
});

test("drops the fields of a configuration stored by an older page", () => {
  assert.deepEqual(
    configurationOf(
      parseConfiguration({
        state: "NOT_CONFIGURED",
        reasons: ["MISSING_CREDENTIALS"],
        details: "API key expired",
      }),
    ),
    { state: "NOT_CONFIGURED" },
  );
});

test("shows each state as a lozenge with its own appearance", () => {
  assert.deepEqual(
    CONFIGURATION_STATES.map((state) => lozengeAppearanceFor(state)),
    ["neutral", "danger", "success", "warning"],
  );
});

test("keeps the message short when the state is a long string", () => {
  const problem = problemOf(
    validateConfiguration("CONFIGURED", { state: "x".repeat(1000) }),
  );
  assert.ok((problem.detail ?? "").length < 100);
});

test("names only the type when the state is not a string", () => {
  const problem = problemOf(
    validateConfiguration("CONFIGURED", { state: { secret: "text" } }),
  );
  assert.equal(problem.detail, "Unknown state: object.");
});
