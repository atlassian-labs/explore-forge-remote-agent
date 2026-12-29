import assert from "node:assert/strict";
import test from "node:test";

import type { ProblemDetails, Result } from "@forge-ahead/errors";

import {
  CONFIGURATION_STATES,
  type Configuration,
  DEFAULT_CONFIGURATION,
  MAX_DETAILS_LENGTH,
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

test("starts as NEVER_CONFIGURED with no details", () => {
  assert.deepEqual(DEFAULT_CONFIGURATION, {
    state: "NEVER_CONFIGURED",
    details: "",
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

test("accepts a valid change and trims the details", () => {
  assert.deepEqual(
    configurationOf(
      validateConfiguration("NEVER_CONFIGURED", {
        state: "CONFIGURED_WITH_WARNINGS",
        details: "  Repo step skipped  ",
      }),
    ),
    {
      state: "CONFIGURED_WITH_WARNINGS",
      details: "Repo step skipped",
    },
  );
});

test("rejects NOT_CONFIGURED before the first setup", () => {
  const problem = problemOf(
    validateConfiguration("NEVER_CONFIGURED", {
      state: "NOT_CONFIGURED",
      details: "",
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
        details: "",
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
      details: "",
    }),
  );
  assert.equal(problem.detail, "Unknown state: BROKEN.");
});

test("rejects details that are too long", () => {
  const problem = problemOf(
    validateConfiguration("CONFIGURED", {
      state: "CONFIGURED",
      details: "x".repeat(MAX_DETAILS_LENGTH + 1),
    }),
  );
  assert.equal(
    problem.detail,
    `Details must be at most ${MAX_DETAILS_LENGTH} characters.`,
  );
});

test("rejects input that is not a configuration", () => {
  for (const input of [
    null,
    "CONFIGURED",
    { state: "CONFIGURED" },
    { state: "CONFIGURED", details: 42 },
  ]) {
    assert.equal(
      problemOf(validateConfiguration("CONFIGURED", input)).detail,
      "Configuration must have a state and details.",
    );
  }
});

test("parses a stored configuration in any state", () => {
  for (const stored of [
    { state: "NEVER_CONFIGURED", details: "" },
    {
      state: "NOT_CONFIGURED",
      details: "API key expired",
    },
    { state: "CONFIGURED", details: "Ready" },
    {
      state: "CONFIGURED_WITH_WARNINGS",
      details: "",
    },
  ]) {
    assert.deepEqual(parseConfiguration(stored), stored);
  }
});

test("falls back to the default for a stored value that is not valid", () => {
  for (const stored of [
    undefined,
    null,
    "CONFIGURED",
    { state: "BROKEN", details: "" },
    { state: "CONFIGURED" },
  ]) {
    assert.deepEqual(parseConfiguration(stored), DEFAULT_CONFIGURATION);
  }
});

test("ignores reasons sent by an older page", () => {
  const result = validateConfiguration("CONFIGURED", {
    state: "NOT_CONFIGURED",
    reasons: ["MISSING_CREDENTIALS"],
    details: "API key expired",
  });
  assert.deepEqual(configurationOf(result), {
    state: "NOT_CONFIGURED",
    details: "API key expired",
  });
});

test("drops the reasons of a configuration stored before they were removed", () => {
  assert.deepEqual(
    parseConfiguration({
      state: "NOT_CONFIGURED",
      reasons: ["MISSING_CREDENTIALS"],
      details: "API key expired",
    }),
    { state: "NOT_CONFIGURED", details: "API key expired" },
  );
});
