# Forge app for the remote agent

This workspace contains the installable Forge component of the reference
implementation. Its [`manifest.yml`](manifest.yml) declares the Jira
`rovo:agentConnector` module and points its A2A 1.0 JSON-RPC transport at the
remote backend.

The Forge app is middleware, not the agent runtime. The remote service owns
A2A task handling and agent work; this app makes that remote available to Jira.

## What the manifest declares

- a Jira-only agent named **Agent Simulator**;
- A2A protocol version `1.0`;
- a JSON-RPC endpoint at `/a2a/json-rpc` forwarded to the configured remote;
- streaming support, so Jira can use `SendStreamingMessage`; and
- the `read:jira-work` scope used by the sample.

`REMOTE_BASE_URL` supplies the remote's public HTTPS base URL at deployment
time. The local development workflow writes it after creating a Cloudflare
Quick Tunnel; see [DEVELOPMENT.md](../../DEVELOPMENT.md).

## Configuration admin page

The connector sets `configuration.supportsLifecycleState: true`,
so it uses the [Agent Configuration State API](https://developer.atlassian.com/platform/forge/apis-reference/agent-configuration-state-api/)
(Forge Early Access Program, subject to change).
A new installation starts as `NEVER_CONFIGURED`, which Atlassian sets,
and the agent is not active until a state is reported.

The manifest also declares a `jira:adminPage` module, **Agent Simulator configuration**,
that Jira administrators open from Jira settings.
It sets `useAsConfig: true`, so Jira uses it as the agent's configuration screen.
It is a UI Kit page, defined in [`src/frontend/index.tsx`](src/frontend/index.tsx),
backed by a resolver in [`src/resolvers/index.ts`](src/resolvers/index.ts).
Saving calls `PUT /forge/installation/v1/{installationId}/agent/module/{moduleKey}/configuration-state`
as the app (`asApp().requestAtlassian`), with the site's cloud ID in `x-cloudid`.
The API needs no extra OAuth scope.
Only when that call succeeds does the page store the new state in Forge storage
(the `storage:app` scope), so it can show the last reported state.

The page edits three values:

- `configurationState`, chosen across the four states;
- `configurationStateReason`, zero or more reasons the chosen state accepts; and
- free-text details (up to 500 characters) that explain the state.

| State | Agent active? | Accepted reasons |
| --- | --- | --- |
| `NEVER_CONFIGURED` | no | none |
| `NOT_CONFIGURED` | no | `MISSING_CREDENTIALS`, `NO_REPOSITORY_CONNECTED`, `INVALID_PLAN_TIER`, `PARTNER_OUT_OF_CREDITS`, `SERVICE_DEGRADED`, `DATA_SOURCE_UNREACHABLE` |
| `CONFIGURED` | yes | none |
| `CONFIGURED_WITH_WARNINGS` | yes | `DATA_SOURCE_UNREACHABLE`, `NO_REPOSITORY_CONNECTED` |

The page lists all four states, but `NEVER_CONFIGURED` is never selectable:
the API does not accept it.
`NOT_CONFIGURED` is not accepted as the first state either,
so the page disables the states the last reported state cannot reach,
and the resolver enforces the same rules.

The API takes only `state`.
The reasons and details are kept on the page and are **not** sent to Jira.
The reason names are provisional.

Existing installations have no state until one is reported,
and their agent stays active.
The page cannot tell that case from a new installation
(there is no read API), so it shows `NEVER_CONFIGURED` until you save a state.

The resolver writes structured logs (`@forge-ahead/logging`) when the configuration is retrieved or saved:
`configuration.retrieved`, `configuration.invalid`, `configuration.saved`, `configuration.rejected`, and `configuration.report_failed`.
Records carry the state and reasons, never the details text.
Read them with `forge logs`.

The tests for the state rules and the API call run with
`npm test --workspace=rovo-agent-connector`.

## Architecture role

```text
Jira Cloud
  │ invokes the installed connector
  ▼
Forge app
  │ forwards A2A JSON-RPC to the Forge remote endpoint
  ▼
Remote A2A service
```

The remote validates the Forge Invocation Token attached to each request before
it dispatches the request to its A2A handler. This manifest does **not** request
app-system or app-user access-token forwarding; add and document those remote
authentication settings only if your agent needs to call Jira APIs.

## Transport selection

The manifest sets `protocols.agent2Agent.jsonRpcTransport.streaming: true`.
That opts this connector into streaming, allowing Jira to send
`SendStreamingMessage` and receive SSE updates. The remote Agent Card also
advertises streaming support. Both declarations are needed to represent the
sample's streaming capability.

For delivery-model guidance, see [Polling vs Streaming](../../docs/explanation/polling-vs-streaming.md).
