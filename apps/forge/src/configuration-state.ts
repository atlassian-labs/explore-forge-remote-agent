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
}

type LozengeAppearance = "neutral" | "danger" | "success" | "warning";

// How the state is shown as a UI Kit lozenge.
export function lozengeAppearanceFor(
  state: ConfigurationState,
): LozengeAppearance {
  switch (state) {
    case "NEVER_CONFIGURED":
      return "neutral";
    case "NOT_CONFIGURED":
      return "danger";
    case "CONFIGURED":
      return "success";
    case "CONFIGURED_WITH_WARNINGS":
      return "warning";
  }
}

export const DEFAULT_CONFIGURATION: Configuration = {
  state: "NEVER_CONFIGURED",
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

// Caller input is untrusted: echo a short string, or only the type of a value
// that is not a string, so a message cannot carry arbitrary content into a
// response or a log.
function shown(value: unknown): string {
  return typeof value === "string" ? value.slice(0, 40) : typeof value;
}

export function isState(value: unknown): value is ConfigurationState {
  return CONFIGURATION_STATES.some((state) => state === value);
}

export function validateConfiguration(
  current: ConfigurationState,
  input: unknown,
): Result<Configuration, ProblemDetails> {
  if (typeof input !== "object" || input === null || !("state" in input)) {
    return invalid("Configuration must have a state.");
  }
  const { state } = input;
  if (!isState(state)) {
    return invalid(`Unknown state: ${shown(state)}.`);
  }
  if (state === "NEVER_CONFIGURED") {
    return invalid(
      "NEVER_CONFIGURED is set by Atlassian and cannot be reported.",
    );
  }
  if (!reachableStates(current).includes(state)) {
    return invalid(`Cannot change from ${current} to ${state}.`);
  }
  return ok({ state });
}

// A stored value can predate a schema change, so it is checked rather than
// trusted. Only the state is kept; fields that are no longer part of the
// configuration are dropped. The caller decides what to do with a problem.
export function parseConfiguration(
  input: unknown,
): Result<Configuration, ProblemDetails> {
  const state =
    typeof input === "object" && input !== null && "state" in input
      ? input.state
      : undefined;
  return isState(state)
    ? ok({ state })
    : invalid("The stored configuration has no known state.");
}
