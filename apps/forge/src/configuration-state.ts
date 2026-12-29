import {
  ok,
  type ProblemDetails,
  type Result,
  StandardError,
} from "@forge-ahead/errors";

export const CONFIGURATION_STATES = [
  "NEVER_CONFIGURED",
  "NOT_CONFIGURED",
  "CONFIGURED",
  "CONFIGURED_WITH_WARNINGS",
] as const;

export type ConfigurationState = (typeof CONFIGURATION_STATES)[number];

export interface Configuration {
  state: ConfigurationState;
  details: string;
}

export const MAX_DETAILS_LENGTH = 500;

export const DEFAULT_CONFIGURATION: Configuration = {
  state: "NEVER_CONFIGURED",
  details: "",
};

// NEVER_CONFIGURED is the initial state, set by Atlassian: it can only move to
// a configured state, and nobody can report it. NOT_CONFIGURED always means
// the agent worked before, so it is not accepted as the first state.
export function reachableStates(
  from: ConfigurationState,
): ConfigurationState[] {
  if (from === "NEVER_CONFIGURED") {
    return ["CONFIGURED", "CONFIGURED_WITH_WARNINGS"];
  }
  return ["NOT_CONFIGURED", "CONFIGURED", "CONFIGURED_WITH_WARNINGS"];
}

function invalid(message: string): Result<never, ProblemDetails> {
  return StandardError.getOrDefault(400).error(message);
}

function isState(value: unknown): value is ConfigurationState {
  return CONFIGURATION_STATES.some((state) => state === value);
}

export function validateConfiguration(
  current: ConfigurationState,
  input: unknown,
): Result<Configuration, ProblemDetails> {
  if (
    typeof input !== "object" ||
    input === null ||
    !("state" in input) ||
    !("details" in input) ||
    typeof input.details !== "string"
  ) {
    return invalid("Configuration must have a state and details.");
  }
  const { state, details } = input;
  if (!isState(state)) {
    return invalid(`Unknown state: ${String(state)}.`);
  }
  if (state === "NEVER_CONFIGURED") {
    return invalid(
      "NEVER_CONFIGURED is set by Atlassian and cannot be reported.",
    );
  }
  if (!reachableStates(current).includes(state)) {
    return invalid(`Cannot change from ${current} to ${state}.`);
  }
  const trimmed = details.trim();
  if (trimmed.length > MAX_DETAILS_LENGTH) {
    return invalid(`Details must be at most ${MAX_DETAILS_LENGTH} characters.`);
  }
  return ok({ state, details: trimmed });
}

// A stored value can predate a schema change, so it is validated rather than
// trusted. Fields that are no longer part of the configuration are dropped. An invalid value reads as never configured.
export function parseConfiguration(input: unknown): Configuration {
  const state =
    typeof input === "object" && input !== null && "state" in input
      ? input.state
      : undefined;
  if (!isState(state)) return DEFAULT_CONFIGURATION;
  const result = validateConfiguration(state, input);
  return result.isOk() ? result.value : DEFAULT_CONFIGURATION;
}
