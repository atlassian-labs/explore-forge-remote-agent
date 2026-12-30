import { asApp, getAppContext } from "@forge/api";
import { kvs } from "@forge/kvs";
import Resolver from "@forge/resolver";
import { err } from "@forge-ahead/errors";
import { createForgeLogger } from "@forge-ahead/logging";

import { type RequestAtlassian, reporterFor } from "../configuration-state-api";
import {
  loadConfiguration,
  saveConfiguration,
  toSaveResponse,
} from "../configuration-store";

const resolver = new Resolver();
const log = createForgeLogger({ name: "configuration-state" });

const requestAtlassian: RequestAtlassian = (path, init) =>
  asApp().requestAtlassian(path, init);

resolver.define("getConfiguration", () => loadConfiguration(kvs, log));

resolver.define("saveConfiguration", async ({ payload, context }) => {
  const reporter = reporterFor(requestAtlassian, {
    installationId: getAppContext().installationAri.installationId,
    installContext: context.installContext,
  });
  if (reporter.isErr()) {
    log.error(
      {
        event: "configuration.report_unavailable",
        detail: reporter.error.detail,
      },
      "Cannot report the configuration state",
    );
    return toSaveResponse(err(reporter.error));
  }
  return toSaveResponse(
    await saveConfiguration(kvs, { report: reporter.value, log }, payload),
  );
});

export const handler = resolver.getDefinitions();
