# Agent instructions

<!-- From the ci-baseline kit. Keep this short: it goes into every agent session, and an
     agent follows a short file more reliably than a long one. Facts and rules, not essays.
     CLAUDE.md imports this file, so Claude Code and other agents read the same rules. -->

TODO: one line on what this project is, and where it runs.

## Layout

| Path | What | Stack |
|------|------|-------|
| TODO | TODO | TODO |

## Checks

Run before every PR. CI runs the same targets:

```bash
make verify                                  # lint, type check, tests
node .ci-baseline/bin/ci-baseline.mjs check  # config, Docker and CI hygiene
```

## Rules

- **One logical change per PR.** The PR title is the squash commit's subject:
  `type(scope): do the thing`, 72 characters or fewer, imperative.
- **Every fix or feature comes with tests.** Show the failing test before the fix when you can.
- **Config is env vars** (docs/CI_CD.md). Secrets have no defaults anywhere, and never go
  into code, docs, commits, logs or prompts.
- **Never read `.env` files or run `make deploy` / `make migrate`.** Those belong to the pipeline.
- **Migrations expand only.** Dropping or renaming waits for a later release.
- **Keep APIs backward compatible** for one release. Other services deploy separately.
- **Don't add a dependency without saying why** in the PR. Prefer what the project already uses.
- **Never push to `main`,** merge, or approve. A person does that.

## Reviews

TODO: list the review documents (docs/*_REVIEW*.md) and say: check their open "Ask"
items before you change those areas, and don't repeat their findings.

## Working with AI

docs/AI_ENGINEERING.md: how reviews by agents are run and checked, and the rules for
features that call a model.
