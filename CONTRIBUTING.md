# Contributing to Simple Comment

Contributions are welcome, whether you are reporting a bug, suggesting an improvement, improving documentation, or writing code. You do not need to be a developer to help.

This guide explains how to participate in the project and submit changes. If you want to work on Simple Comment locally, see the [development guide](docs/DEVELOPMENT.md). If you want to deploy it on your website, see the [installation guide](docs/INSTALLATION.md).

## Reporting bugs and suggesting improvements

Start by checking the [existing issues](https://github.com/rendall/simple-comment/issues) to see whether someone has already reported the problem or proposed a similar improvement.

When [opening an issue](https://github.com/rendall/simple-comment/issues/new), explain what you are trying to do and, for a bug, what you expected to happen, what actually happened, and how to reproduce it. Include relevant version or environment information if available. Do not include passwords, API keys, or private comment data.

For security vulnerabilities, use the private contact options in the [security policy](SECURITY.md) rather than posting sensitive details publicly.

## Proposing changes

If you're a developer and would like to contribute code, we'd love to hear from you. Before making changes, please open an issue or join an existing discussion about what you'd like to work on. This gives us a chance to agree on the approach and ensures that your time and effort are well spent.

### Performance

Simple Comment treats performance as a product requirement. Consider the performance impact of proposed changes and provide evidence proportionate to that impact. See the [performance policy](docs/PERFORMANCE_POLICY.md) for the project's principles and contribution expectations.

### Contributor License Agreement

All contributions are subject to the [Contributor License Agreement](CLA.md). By submitting a contribution for inclusion in the project, you agree to its terms. Please read the agreement before contributing.

In plain language, you retain ownership of your contributions while giving Simple Comment permission to use, modify, and distribute them. The agreement also allows Simple Comment to change its software license in the future without having to seek permission from every contributor, including offering the software under proprietary or commercial licenses.

You are not giving up your copyright or your right to use your own work elsewhere.

We may also ask you to confirm your acceptance explicitly in a GitHub issue or pull request. No paperwork is necessary. The [full agreement](CLA.md) sets out the binding terms and explains how acceptance works.

## Submitting a pull request

1. Read the [contributor license agreement](CLA.md) and make sure you agree to its terms before submitting a contribution.
2. Fork the repository and create a branch for your change.
3. Follow the [development guide](docs/DEVELOPMENT.md) to set up your local environment.
4. Keep changes focused on the issue being addressed. Update relevant tests and documentation when behavior changes.
5. Run `yarn run ci:local` before submitting your pull request to select the [appropriate validation path](docs/norms/ci-parity.md#local-validation-before-a-pr). Use the PR's actual base for intermediate branches. After changing the target, [close and reopen the PR and verify the new result](docs/norms/ci-parity.md#after-changing-the-target-branch).
6. Open a [pull request](https://github.com/rendall/simple-comment/pulls) describing what changed, why, and how you validated it. Link the relevant issue and mention any known limitations. For `master`, complete [release readiness](docs/norms/implementation.md#release-readiness-before-merging-into-master) with the maintainer before merging.

For more detail on development commands, testing, and optional browser checks, refer to the [development guide](docs/DEVELOPMENT.md).
