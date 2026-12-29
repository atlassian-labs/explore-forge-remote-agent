import { err, type ProblemDetails, type Result } from "@forge-ahead/errors";
import type { ForgeLogger } from "@forge-ahead/logging";
import type { ReportState } from "./configuration-state-api";
import {
  type Configuration,
  DEFAULT_CONFIGURATION,
  parseConfiguration,
  validateConfiguration,
} from "./configuration-state";

export const CONFIGURATION_KEY = "configuration";

export interface KeyValueStore {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
}

export type SaveConfigurationResponse =
  | { configuration: Configuration }
  | { problem: ProblemDetails };

// The resolver answers over the Forge bridge, which carries plain data only,
// so a Result is unwrapped into one of two plain shapes.
export function toSaveResponse(
  result: Result<Configuration, ProblemDetails>,
): SaveConfigurationResponse {
  return result.isOk()
    ? { configuration: result.value }
    : { problem: result.error };
}

// Records carry the state and reasons, never the free-text details, which an
// admin may fill with anything.
export async function loadConfiguration(
  store: KeyValueStore,
  log: ForgeLogger,
): Promise<Configuration> {
  const stored = await store.get(CONFIGURATION_KEY);
  const configuration = parseConfiguration(stored);
  if (stored === undefined) {
    log.info(
      {
        event: "configuration.retrieved",
        source: "default",
        state: configuration.state,
        reasons: configuration.reasons,
      },
      "Nothing stored yet; using the default configuration",
    );
  } else if (configuration === DEFAULT_CONFIGURATION) {
    log.warn(
      {
        event: "configuration.invalid",
        state: configuration.state,
        reasons: configuration.reasons,
      },
      "Stored configuration is not valid; using the default configuration",
    );
  } else {
    log.info(
      {
        event: "configuration.retrieved",
        source: "stored",
        state: configuration.state,
        reasons: configuration.reasons,
      },
      "Retrieved the stored configuration",
    );
  }
  return configuration;
}

export async function saveConfiguration(
  store: KeyValueStore,
  { report, log }: { report: ReportState; log: ForgeLogger },
  input: unknown,
): Promise<Result<Configuration, ProblemDetails>> {
  const current = await loadConfiguration(store, log);
  const result = validateConfiguration(current.state, input);
  if (result.isErr()) {
    log.warn(
      {
        event: "configuration.rejected",
        from: current.state,
        requested: requestedState(input),
        detail: result.error.detail,
      },
      "Configuration change rejected",
    );
    return result;
  }
  // Report first: the stored state must not run ahead of what Jira knows.
  const reported = await report(result.value.state);
  if (reported.isErr()) {
    log.error(
      {
        event: "configuration.report_failed",
        state: result.value.state,
        status: reported.error.status,
        detail: reported.error.detail,
      },
      "Reporting the configuration state failed",
    );
    return err(reported.error);
  }
  await store.set(CONFIGURATION_KEY, result.value);
  log.info(
    {
      event: "configuration.saved",
      from: current.state,
      state: result.value.state,
      reasons: result.value.reasons,
      detailsLength: result.value.details.length,
    },
    "Saved and reported the configuration",
  );
  return result;
}

function requestedState(input: unknown): unknown {
  return typeof input === "object" && input !== null && "state" in input
    ? input.state
    : undefined;
}
