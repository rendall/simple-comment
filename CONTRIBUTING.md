# Contributing to Simple Comment

Contributions are welcome, whether you are reporting a bug, suggesting an improvement, improving documentation, or writing code. You do not need to be a developer to help.

This guide explains how to participate in the project and submit changes. If you want to work on Simple Comment locally, see the [development guide](docs/DEVELOPMENT.md). If you want to deploy it on your website, see the [installation guide](docs/INSTALLATION.md).

## Reporting bugs and suggesting improvements

Start by checking the [existing issues](https://github.com/rendall/simple-comment/issues) to see whether someone has already reported the problem or proposed a similar improvement.

When [opening an issue](https://github.com/rendall/simple-comment/issues/new), explain what you are trying to do and, for a bug, what you expected to happen, what actually happened, and how to reproduce it. Include relevant version or environment information if available. Do not include passwords, API keys, or private comment data.

For security vulnerabilities, use the private contact options in the [security policy](SECURITY.md) rather than posting sensitive details publicly.

## Proposing changes

If you're a developer and would like to contribute code, we'd love to hear from you. Before making changes, please open an issue or join an existing discussion about what you'd like to work on. This gives us a chance to agree on the approach and ensures that your time and effort are well spent.

### Contributor License Agreement

Before contributing code, please read and agree to the [Contributor License Agreement](CLA.md).

In plain language, you retain ownership of your contributions while giving Simple Comment permission to use, modify, and distribute them. The agreement also allows Simple Comment to change its software license in the future without having to seek permission from every contributor, including offering the software under proprietary or commercial licenses.

You are not giving up your copyright or your right to use your own work elsewhere.

Accepting the agreement is as simple as posting a statement of agreement on a GitHub issue or pull request. No paperwork is necessary. The [full agreement](CLA.md) explains how to accept a specific version and sets out the binding terms.

## Submitting a pull request

1. Make sure you have accepted the [contributor license agreement](CLA.md).
2. Fork the repository and create a branch for your change.
3. Follow the [development guide](docs/DEVELOPMENT.md) to set up your local environment.
4. Keep changes focused on the issue being addressed. Update relevant tests and documentation when behavior changes.
5. Run `yarn run ci:local` before submitting your pull request. This mirrors the required pull request validation workflow.
6. Open a [pull request](https://github.com/rendall/simple-comment/pulls) describing what changed, why, and how you validated it. Link the relevant issue and mention any known limitations.

For more detail on development commands, testing, and optional browser checks, refer to the [development guide](docs/DEVELOPMENT.md).
