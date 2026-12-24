# Agent instructions

This repository is a reference implementation of a Rovo agent connector.
[DEVELOPMENT.md](DEVELOPMENT.md) covers setup and the repository layout,
and [the review guidelines](.rovodev/.review-agent.md)
cover the conventions that reviews check.

## Work test-first

Follow [Test-driven development](CONTRIBUTING.md#test-driven-development)
for every behavior change and bug fix.

1. Before you edit `apps/remote/src/` or `scripts/`,
   add or change a test in `apps/remote/test/*.test.ts` or `test/*.test.sh`.
2. Run it and show the failure.
   Confirm that it fails because the behavior is missing,
   not because of a compile error, a typo, or a missing import.
3. Make the smallest change that makes it pass, then run the test again.
4. Refactor only while the tests stay green.
5. Finish with `npm run check`,
   and also `npm run test:scripts` when `scripts/` or `test/` changed.

When you report the work, include the failing run and the passing run.

Rules for tests:

- Keep tests deterministic.
  Inject `delay`, `jiraFetch`, `jwksUrl`, and `scenarios` through `ServerOptions`,
  and stub native tools in shell tests.
  Never call real Forge, Jira, or Cloudflare services.
- Never delete, skip, or weaken a test to make a change pass.
  If a test is wrong, say so and fix it as its own step.
- A new or changed `apps/scenarios/*.yaml` matching rule or step type
  starts with a failing case in `scenarios.test.ts` or `scenario-runner.test.ts`.
- Documentation-only and formatting-only changes need no new test.

## Commands

```bash
npm run test:watch   # compile and rerun remote tests on save
npm test             # one full run of the remote tests
npm run test:scripts # shell contract tests
npm run check        # format, lint, typecheck, and tests
```
