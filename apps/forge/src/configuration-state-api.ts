import { route, type Route } from "@forge/api";
import {
  ok,
  type ProblemDetails,
  type Result,
  StandardError,
  toErrorMessage,
} from "@forge-ahead/errors";
import type { ConfigurationState } from "./configuration-state";

// The `key` of the rovo:agentConnector module in manifest.yml.
export const AGENT_MODULE_KEY = "minimal-connector";

export interface ApiResponse {
  ok: boolean;
  status: number;
  text(): Promise<string>;
}

export type RequestAtlassian = (
  path: Route,
  init: { method: string; headers: Record<string, string>; body: string },
) => Promise<ApiResponse>;

export type ReportState = (
  state: ConfigurationState,
) => Promise<Result<undefined, ProblemDetails>>;

// See the Agent Configuration State REST API. The `route` tag rejects an
// installation ID that would change the path.
export function configurationStatePath(installationId: string): Route {
  return route`/forge/installation/v1/${installationId}/agent/module/${AGENT_MODULE_KEY}/configuration-state`;
}

// The install context is `ari:cloud:{product}::site/{cloudId}`.
export function cloudIdFrom(installContext: string | undefined) {
  return installContext?.split("/").pop() || undefined;
}

export function createStateReporter(
  request: RequestAtlassian,
  { installationId, cloudId }: { installationId: string; cloudId: string },
): ReportState {
  return async (state) => {
    try {
      const response = await request(configurationStatePath(installationId), {
        method: "PUT",
        headers: { "x-cloudid": cloudId, "Content-Type": "application/json" },
        body: JSON.stringify({ state }),
      });
      if (response.ok) return ok(undefined);
      return StandardError.getOrDefault(response.status).error(
        `Failed to set configuration state: ${response.status} ${await response.text()}`,
      );
    } catch (error) {
      return StandardError.getOrDefault(502).error(
        `Failed to set configuration state: ${toErrorMessage(error)}`,
      );
    }
  };
}

// Builds the reporter for the invoking installation, or says why it cannot.
export function reporterFor(
  request: RequestAtlassian,
  {
    installationId,
    installContext,
  }: { installationId: string; installContext: string | undefined },
): Result<ReportState, ProblemDetails> {
  const cloudId = cloudIdFrom(installContext);
  if (!cloudId) {
    return StandardError.getOrDefault(500).error(
      "The install context has no cloud ID.",
    );
  }
  return ok(createStateReporter(request, { installationId, cloudId }));
}
