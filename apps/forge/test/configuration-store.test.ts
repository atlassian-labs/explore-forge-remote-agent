import assert from "node:assert/strict";
import test from "node:test";

import type { ProblemDetails, Result } from "@forge-ahead/errors";
import { err, ok } from "@forge-ahead/errors";

import { createForgeLogger } from "@forge-ahead/logging";

import type { ConfigurationState } from "../src/configuration-state";
import {
  CONFIGURATION_KEY,
  type KeyValueStore,
  loadConfiguration,
  saveConfiguration,
  toSaveResponse,
} from "../src/configuration-store";

function capturingLogger() {
  const records: Record<string, unknown>[] = [];
  const log = createForgeLogger(
    { env: { LOG_LEVEL: "info" } },
    { write: (chunk: string) => void records.push(JSON.parse(chunk)) },
  );
  return { log, records };
}

const quiet = capturingLogger().log;

const reportOk = async () => ok(undefined);

function recordingReporter(
  outcome: Result<undefined, ProblemDetails> = ok(undefined),
) {
  const reported: ConfigurationState[] = [];
  return {
    reported,
    report: async (state: ConfigurationState) => {
      reported.push(state);
      return outcome;
    },
  };
}

function memoryStore(initial?: unknown): KeyValueStore & {
  data: Map<string, unknown>;
} {
  const data = new Map<string, unknown>();
  if (initial !== undefined) data.set(CONFIGURATION_KEY, initial);
  return {
    data,
    get: async (key) => data.get(key),
    set: async (key, value) => {
      data.set(key, value);
    },
  };
}

test("loads NEVER_CONFIGURED when nothing is stored", async () => {
  assert.deepEqual(await loadConfiguration(memoryStore(), quiet), {
    state: "NEVER_CONFIGURED",
  });
});

test("loads the stored configuration", async () => {
  const stored = {
    state: "CONFIGURED",
  };
  assert.deepEqual(await loadConfiguration(memoryStore(stored), quiet), stored);
});

test("loads a stored NOT_CONFIGURED configuration", async () => {
  const stored = {
    state: "NOT_CONFIGURED",
  };
  assert.deepEqual(await loadConfiguration(memoryStore(stored), quiet), stored);
});

test("saves a valid change and returns it", async () => {
  const store = memoryStore();
  const result = await saveConfiguration(
    store,
    { report: reportOk, log: quiet },
    {
      state: "CONFIGURED",
    },
  );
  assert.deepEqual(result.isOk() && result.value, {
    state: "CONFIGURED",
  });
  assert.deepEqual(store.data.get(CONFIGURATION_KEY), {
    state: "CONFIGURED",
  });
});

test("validates against the stored state, not the submitted one", async () => {
  const store = memoryStore();
  const result = await saveConfiguration(
    store,
    { report: reportOk, log: quiet },
    {
      state: "NOT_CONFIGURED",
    },
  );
  assert.equal(result.isErr(), true);
  assert.equal(store.data.has(CONFIGURATION_KEY), false);
});

test("moves a configured agent to NOT_CONFIGURED", async () => {
  const store = memoryStore({
    state: "CONFIGURED",
  });
  const result = await saveConfiguration(
    store,
    { report: reportOk, log: quiet },
    {
      state: "NOT_CONFIGURED",
    },
  );
  assert.equal(result.isOk(), true);
  assert.deepEqual(store.data.get(CONFIGURATION_KEY), {
    state: "NOT_CONFIGURED",
  });
});

test("loads NEVER_CONFIGURED when the stored value is not valid", async () => {
  const store = memoryStore({ state: "BROKEN" });
  assert.deepEqual(await loadConfiguration(store, quiet), {
    state: "NEVER_CONFIGURED",
  });
});

test("answers a saved configuration as plain data", async () => {
  const response = toSaveResponse(
    await saveConfiguration(
      memoryStore(),
      { report: reportOk, log: quiet },
      {
        state: "CONFIGURED",
      },
    ),
  );
  assert.deepEqual(JSON.parse(JSON.stringify(response)), {
    configuration: { state: "CONFIGURED" },
  });
});

test("answers a rejected change as plain problem details", async () => {
  const response = toSaveResponse(
    await saveConfiguration(
      memoryStore(),
      { report: reportOk, log: quiet },
      {
        state: "NOT_CONFIGURED",
      },
    ),
  );
  const plain = JSON.parse(JSON.stringify(response));
  assert.equal(
    plain.problem.detail,
    "Cannot change from NEVER_CONFIGURED to NOT_CONFIGURED.",
  );
});

test("reports the new state before storing it", async () => {
  const store = memoryStore();
  const reporter = recordingReporter();
  await saveConfiguration(
    store,
    { report: reporter.report, log: quiet },
    {
      state: "CONFIGURED_WITH_WARNINGS",
    },
  );
  assert.deepEqual(reporter.reported, ["CONFIGURED_WITH_WARNINGS"]);
  assert.deepEqual(store.data.get(CONFIGURATION_KEY), {
    state: "CONFIGURED_WITH_WARNINGS",
  });
});

test("keeps the state of a stored value that has extra fields", async () => {
  const { log, records } = capturingLogger();
  const loaded = await loadConfiguration(
    memoryStore({ state: "CONFIGURED", reasons: ["OLD"], details: "x" }),
    log,
  );
  assert.deepEqual(loaded, { state: "CONFIGURED" });
  assert.equal(records[0]?.event, "configuration.retrieved");
});

test("keeps the stored state when reporting fails", async () => {
  const stored = { state: "CONFIGURED" };
  const store = memoryStore(stored);
  const reporter = recordingReporter(
    err({ status: 404, detail: "Failed to report state: 404" }),
  );
  const result = await saveConfiguration(
    store,
    { report: reporter.report, log: quiet },
    {
      state: "NOT_CONFIGURED",
    },
  );
  assert.equal(
    result.isErr() && result.error.detail,
    "Failed to report state: 404",
  );
  assert.deepEqual(store.data.get(CONFIGURATION_KEY), stored);
});

test("does not report a change that is not valid", async () => {
  const reporter = recordingReporter();
  const result = await saveConfiguration(
    memoryStore(),
    { report: reporter.report, log: quiet },
    {
      state: "NOT_CONFIGURED",
    },
  );
  assert.equal(result.isErr(), true);
  assert.deepEqual(reporter.reported, []);
});

test("logs the configuration it retrieves", async () => {
  const { log, records } = capturingLogger();
  await loadConfiguration(
    memoryStore({
      state: "NOT_CONFIGURED",
    }),
    log,
  );
  assert.equal(records.length, 1);
  assert.deepEqual(
    {
      level: records[0]?.level,
      event: records[0]?.event,
      source: records[0]?.source,
      state: records[0]?.state,
    },
    {
      level: "info",
      event: "configuration.retrieved",
      source: "stored",
      state: "NOT_CONFIGURED",
    },
  );
});

test("logs that nothing was stored yet", async () => {
  const { log, records } = capturingLogger();
  await loadConfiguration(memoryStore(), log);
  assert.equal(records[0]?.event, "configuration.retrieved");
  assert.equal(records[0]?.source, "default");
  assert.equal(records[0]?.state, "NEVER_CONFIGURED");
});

test("warns when the stored value is not valid", async () => {
  const { log, records } = capturingLogger();
  await loadConfiguration(memoryStore({ state: "BROKEN" }), log);
  assert.equal(records.length, 1);
  assert.equal(records[0]?.level, "warn");
  assert.equal(records[0]?.event, "configuration.invalid");
  assert.equal(records[0]?.fallback, "NEVER_CONFIGURED");
  assert.equal(
    records[0]?.detail,
    "The stored configuration has no known state.",
  );
});

test("logs a saved configuration without fields an older page sends", async () => {
  const { log, records } = capturingLogger();
  const store = memoryStore({ state: "CONFIGURED" });
  await saveConfiguration(
    store,
    { report: reportOk, log },
    {
      state: "NOT_CONFIGURED",
      details: "secret-looking details",
    },
  );
  const saved = records.find(
    (record) => record.event === "configuration.saved",
  );
  assert.equal(saved?.level, "info");
  assert.equal(saved?.from, "CONFIGURED");
  assert.equal(saved?.state, "NOT_CONFIGURED");
  assert.equal(JSON.stringify(records).includes("secret-looking"), false);
});

test("warns when a change is rejected", async () => {
  const { log, records } = capturingLogger();
  await saveConfiguration(
    memoryStore(),
    { report: reportOk, log },
    { state: "NOT_CONFIGURED" },
  );
  const rejected = records.find(
    (record) => record.event === "configuration.rejected",
  );
  assert.equal(rejected?.level, "warn");
  assert.equal(rejected?.from, "NEVER_CONFIGURED");
  assert.equal(rejected?.requested, "NOT_CONFIGURED");
  assert.equal(
    rejected?.detail,
    "Cannot change from NEVER_CONFIGURED to NOT_CONFIGURED.",
  );
  assert.equal(
    records.some((record) => record.event === "configuration.saved"),
    false,
  );
});

test("logs an error when reporting the state fails", async () => {
  const { log, records } = capturingLogger();
  const reporter = recordingReporter(
    err({ status: 404, detail: "Failed to set configuration state: 404" }),
  );
  await saveConfiguration(
    memoryStore(),
    { report: reporter.report, log },
    { state: "CONFIGURED" },
  );
  const failed = records.find(
    (record) => record.event === "configuration.report_failed",
  );
  assert.equal(failed?.level, "error");
  assert.equal(failed?.state, "CONFIGURED");
  assert.equal(failed?.status, 404);
  assert.equal(failed?.detail, "Failed to set configuration state: 404");
  assert.equal(
    records.some((record) => record.event === "configuration.saved"),
    false,
  );
});

test("logs only a marker for a requested state that is not a known state", async () => {
  const { log, records } = capturingLogger();
  const longState = "x".repeat(1000);
  for (const state of [longState, { secret: "text" }, 42]) {
    await saveConfiguration(
      memoryStore(),
      { report: reportOk, log },
      { state },
    );
  }
  const rejected = records.filter(
    (record) => record.event === "configuration.rejected",
  );
  assert.deepEqual(
    rejected.map((record) => record.requested),
    ["<string>", "<object>", "<number>"],
  );
  assert.equal(JSON.stringify(records).includes(longState), false);
  assert.equal(JSON.stringify(records).includes("secret"), false);
});

test("answers a problem when the state was reported but not stored", async () => {
  const { log, records } = capturingLogger();
  const store: KeyValueStore = {
    get: async () => undefined,
    set: async () => {
      throw new Error("storage unavailable");
    },
  };
  const reporter = recordingReporter();
  const result = await saveConfiguration(
    store,
    { report: reporter.report, log },
    { state: "CONFIGURED" },
  );
  assert.deepEqual(reporter.reported, ["CONFIGURED"]);
  assert.equal(result.isErr() && result.error.status, 500);
  assert.equal(
    result.isErr() && result.error.detail,
    "The state was reported to Jira but could not be saved: storage unavailable",
  );
  const failed = records.find(
    (record) => record.event === "configuration.save_failed",
  );
  assert.equal(failed?.level, "error");
  assert.equal(failed?.state, "CONFIGURED");
  assert.equal(
    records.some((record) => record.event === "configuration.saved"),
    false,
  );
});
