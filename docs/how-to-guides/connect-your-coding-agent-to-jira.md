# How to Connect Your Coding Agent to Jira

Use this guide to connect a coding agent to Jira so that it can automate code
changes, draft pull requests, and progress work items automatically.

## Prerequisites

Before you set up a coding agent, ensure you have:

- A Jira Cloud instance with
  [Rovo](https://www.atlassian.com/software/rovo/guides/admin-guide/rovo-activation#confirm-activation)
  enabled.
- Admin rights to install a coding app, or the ability to submit a request to
  your admin.
- An active subscription for your chosen agent.
- A code repository the agent can work in.

Select your tool below to see its setup steps.

## Jira Coding Agent

The Jira Coding Agent is already available on your site. It works with
[Bitbucket Cloud](https://support.atlassian.com/jira-cloud-administration/docs/integrate-bitbucket-with-jira/)
and [GitHub](https://support.atlassian.com/organization-administration/docs/connect-github-to-teamwork-graph/)
repositories.

No installation is needed. Delegate a work item to the agent to see how it
works.

## GitHub Copilot

1. Open the **GitHub Copilot for Jira** app on the Atlassian Marketplace.
2. Select **Get it now**, choose your site, then review and install the app (or
   submit a request to your admin).
3. If you are not automatically redirected, open the
   [GitHub Copilot for Jira](https://github.com/apps/github-copilot-for-jira)
   page on the GitHub Marketplace, sign in if required, and click **Install**.
4. Back in Jira, go to **Project settings → Apps → Manage apps**.
5. Find **GitHub Copilot for Jira** and select **Configure**.
6. Enable the GitHub organization you want to grant access to.

For more information, see the
[full setup guide](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/cloud-agent/integrate-cloud-agent-with-jira).

## Cursor

1. In your
   [Cursor integrations settings](https://www.cursor.com/dashboard/integrations),
   click **Connect** next to Jira.
2. Open the **Cursor** app on the Atlassian Marketplace.
3. Select **Get it now**, choose your site, then review and install the app (or
   submit a request to your admin).
4. Go to **Project settings → Apps → Manage apps**.
5. Find **Cursor** and select **Configure**.
6. Select **Connect to Cursor**.
7. Connect your Jira site to your Cursor team.

For more information, see the
[full setup guide](https://cursor.com/docs/integrations/jira).

## Claude

The Claude for Jira coding agent requires two credentials:

- An Anthropic API key for **Claude Managed Agents**.
- A **GitHub personal access token** for your GitHub service account.

Once you have these:

1. Open the **Claude for Jira** app on the Atlassian Marketplace.
2. Select **Get it now**, choose your site, then review and install the app (or
   submit a request to your admin).
3. Go to **Project settings → Apps → Manage apps**.
4. Find **Claude Agent for Jira** and select **Configure**.
5. In the **Claude Managed Agents API Key** field, paste your API key.
6. Once verified, click **Create Agent** and confirm the Claude agent appears in
   your Anthropic Console.
7. In the **GitHub Personal Access Token** field, paste and verify your access
   token.
8. Click **Save configuration**.

For more information, see the
[full setup guide](https://support.atlassian.com/jira-software-cloud/docs/set-up-claude-agent-for-jira/).

## Connect your own agent

To connect an agent that runs on your own infrastructure, use the connector in
this repository. Follow
[Run the Sample End-to-End](../tutorials/run-the-sample-end-to-end.md) and read
[Rovo Agents vs Remote Agent Connectors](../explanation/rovo-agent-vs-agent-connector.md)
to choose the right module.
