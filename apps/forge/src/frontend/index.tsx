import { invoke } from "@forge/bridge";
import ForgeReconciler, {
  Code,
  Inline,
  Link,
  Lozenge,
  RadioGroup,
  SectionMessage,
  Stack,
  Text,
  Button,
} from "@forge/react";
import React, { useEffect, useState } from "react";

import {
  CONFIGURATION_STATES,
  type Configuration,
  lozengeAppearanceFor,
  reachableStates,
} from "../configuration-state";
import type { SaveConfigurationResponse } from "../configuration-store";

// Without invoke metadata the bridge resolves to the resolver's return value.
async function call<T>(functionKey: string, payload?: Configuration) {
  return (await invoke(functionKey, payload)) as T;
}

type Status = { appearance: "success" | "error"; message: string };

function failure(error: unknown): Status {
  return {
    appearance: "error",
    message: error instanceof Error ? error.message : "The request failed.",
  };
}

function StatusMessage({ status }: { status: Status | undefined }) {
  return status ? (
    <SectionMessage appearance={status.appearance}>
      <Text>{status.message}</Text>
    </SectionMessage>
  ) : null;
}

const App = () => {
  const [saved, setSaved] = useState<Configuration | undefined>();
  const [draft, setDraft] = useState<Configuration | undefined>();
  const [status, setStatus] = useState<Status | undefined>();

  useEffect(() => {
    call<Configuration>("getConfiguration")
      .then((configuration) => {
        setSaved(configuration);
        setDraft(configuration);
      })
      .catch((error: unknown) => setStatus(failure(error)));
  }, []);

  if (!saved || !draft) {
    return status ? <StatusMessage status={status} /> : <Text>Loading...</Text>;
  }

  const reachable = reachableStates(saved.state);

  const save = async () => {
    try {
      const response = await call<SaveConfigurationResponse>(
        "saveConfiguration",
        draft,
      );
      if ("configuration" in response) {
        setSaved(response.configuration);
        setDraft(response.configuration);
        setStatus({ appearance: "success", message: "Configuration saved." });
      } else {
        setStatus({
          appearance: "error",
          message: response.problem.detail ?? "The change was rejected.",
        });
      }
    } catch (error) {
      setStatus(failure(error));
    }
  };

  return (
    <Stack space="space.200">
      <Inline space="space.100" alignBlock="center">
        <Text>Last reported state:</Text>
        <Lozenge appearance={lozengeAppearanceFor(saved.state)} isBold>
          {saved.state}
        </Lozenge>
      </Inline>
      <Text>
        The state changes through the{" "}
        <Code>
          {
            "PUT /forge/installation/v1/{installationId}/agent/module/{moduleKey}/configuration-state"
          }
        </Code>{" "}
        API, and saving this page calls it. For the details, read the{" "}
        <Link
          href="https://developer.atlassian.com/platform/forge/apis-reference/agent-configuration-state-api/"
          openNewTab
        >
          Agent Configuration State API documentation
        </Link>
        .
      </Text>
      <Text>
        A new agent starts as NEVER_CONFIGURED, which Atlassian sets and nobody
        can report. From there it can only move to CONFIGURED or
        CONFIGURED_WITH_WARNINGS. After that it moves between NOT_CONFIGURED,
        CONFIGURED, and CONFIGURED_WITH_WARNINGS.
      </Text>
      <Text weight="bold">configurationState</Text>
      <RadioGroup
        name="configurationState"
        value={draft.state}
        options={CONFIGURATION_STATES.map((state) => ({
          name: "configurationState",
          label: state,
          value: state,
          isDisabled: !reachable.includes(state),
        }))}
        onChange={(event) => {
          const state = CONFIGURATION_STATES.find(
            (candidate) => candidate === event.target.value,
          );
          if (state) setDraft({ ...draft, state });
        }}
      />
      <StatusMessage status={status} />
      <Inline>
        <Button
          appearance="primary"
          isDisabled={!reachable.includes(draft.state)}
          onClick={save}
        >
          Save
        </Button>
      </Inline>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
