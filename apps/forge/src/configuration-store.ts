import {
  err,
  type ProblemDetails,
  type Result,
  StandardError,
  toErrorMessage,
} from "@forge-ahead/errors";
import type { ForgeLogger } from "@forge-ahead/logging";
import type { ReportState } from "./configuration-state-api";
import {
  type Configuration,
  DEFAULT_CONFIGURATION,
  isState,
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

export async function loadConfiguration(
  store: KeyValueStore,
  log: ForgeLogger,
): Promise<Configuration> {
  const stored = await store.get(CONFIGURATION_KEY);
  if (stored === undefined) {
    log.info(
      {
        event: "configuration.retrieved",
        source: "default",
        state: DEFAULT_CONFIGURATION.state,
      },
      "Nothing stored yet; using the default configuration",
    );
    return DEFAULT_CONFIGURATION;
  }
  const parsed = parseConfiguration(stored);
  if (parsed.isErr()) {
    log.warn(
      {
        event: "configuration.invalid",
        fallback: DEFAULT_CONFIGURATION.state,
        detail: parsed.error.detail,
      },
      "Stored configuration is not valid; using the default configuration",
    );
    return DEFAULT_CONFIGURATION;
  }
  log.info(
    {
      event: "configuration.retrieved",
      source: "stored",
      state: parsed.value.state,
    },
    "Retrieved the stored configuration",
  );
  return parsed.value;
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
  try {
    await store.set(CONFIGURATION_KEY, result.value);
  } catch (error) {
    // Jira now has the new state but storage still has the old one.
    const message = toErrorMessage(error);
    log.error(
      {
        event: "configuration.save_failed",
        state: result.value.state,
        detail: message,
      },
      "The state was reported but could not be stored",
    );
    return StandardError.getOrDefault(500).error(
      `The state was reported to Jira but could not be saved: ${message}`,
    );
  }
  log.info(
    {
      event: "configuration.saved",
      from: current.state,
      state: result.value.state,
    },
    "Saved and reported the configuration",
  );
  return result;
}

// The payload is untrusted: log a known state, and otherwise only a marker.
function requestedState(input: unknown): string {
  const state =
    typeof input === "object" && input !== null && "state" in input
      ? input.state
      : undefined;
  return isState(state) ? state : `<${typeof state}>`;
}
