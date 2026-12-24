# Contributing

Thank you for considering a contribution to this project!
Pull requests, issues and comments are welcome.
For pull requests, please:

- Write tests first; see [Test-driven development](#test-driven-development)
- Follow the existing style
- Separate unrelated changes into multiple pull requests

See the existing issues for things to start contributing.

For bigger changes, please make sure you start a discussion first by creating an issue and explaining the intended change.

Atlassian requires contributors to sign a Contributor License Agreement,
known as a CLA.
This serves as a record stating
that the contributor is entitled to contribute the code/documentation/translation to the project
and is willing to have it used in distributions and derivative works (or is willing to transfer ownership).

Prior to accepting your contributions,
we ask that you please follow the appropriate link below to digitally sign the CLA.
The Corporate CLA is for those who are contributing as a member of an organization
and the individual CLA is for those contributing as an individual.

- [CLA for corporate contributors](https://opensource.atlassian.com/corporate)
- [CLA for individuals](https://opensource.atlassian.com/individual)

## Test-driven development

This project works test-first.
For every new feature and bug fix:

1. **Red:** write or change a test that describes the behavior you want.
   Run it and confirm that it fails for the reason you expect,
   not because of a typo or a missing import.
2. **Green:** write the smallest change that makes the test pass.
3. **Refactor:** tidy the code and the test while the suite stays green.

Keep each cycle small:
one A2A behavior, one scenario step type, or one script option.
For a bug fix, the first test reproduces the bug.

Tests live next to the code they cover:

- remote behavior in `apps/remote/test/*.test.ts`,
  run with `npm test` or `npm run test:watch`
- script behavior in `test/*.test.sh`,
  run with `npm run test:scripts`

[DEVELOPMENT.md](DEVELOPMENT.md#test-driven-loop) describes the local loop.
