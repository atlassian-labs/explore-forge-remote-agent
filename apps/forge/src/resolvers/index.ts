import { asApp, assumeTrustedRoute, getAppContext } from "@forge/api";
import { kvs } from "@forge/kvs";
import Resolver from "@forge/resolver";
import { createForgeLogger } from "@forge-ahead/logging";

import {
  cloudIdFrom,
  createStateReporter,
  type RequestAtlassian,
} from "../configuration-state-api";
import {
  loadConfiguration,
  saveConfiguration,
  toSaveResponse,
} from "../configuration-store";

const resolver = new Resolver();
const log = createForgeLogger({ name: "configuration-state" });

const requestAtlassian: RequestAtlassian = (path, init) =>
  asApp().requestAtlassian(assumeTrustedRoute(path), init);

resolver.define("getConfiguration", () => loadConfiguration(kvs, log));

resolver.define("saveConfiguration", async ({ payload, context }) => {
  const cloudId = cloudIdFrom(context.installContext);
  if (!cloudId) throw new Error("The install context has no cloud ID.");
  const report = createStateReporter(requestAtlassian, {
    installationId: getAppContext().installationAri.installationId,
    cloudId,
  });
  return toSaveResponse(await saveConfiguration(kvs, { report, log }, payload));
});

export const handler = resolver.getDefinitions();
