# Engineering baseline wiki

The reference behind the `ci-baseline` kit: what good engineers have learned about code,
history, delivery, distributed systems, operations and AI, with examples and the lessons
from this repository. The kit copies the mechanics into a project. This wiki explains why.

## How to use it

- **Starting a project:** run `ci-baseline init`, then read [Starting a project](Starting-a-Project.md).
- **Making a decision:** find the topic below. Each page leads with rules, then examples,
  then the sources.
- **Reviewing a PR:** use [Code review](Code-Review.md) and the PR template the kit installs.

## Pages

| Page | What it covers |
|---|---|
| [Starting a project](Starting-a-Project.md) | The day-one checklist, in order |
| [Code craft](Code-Craft.md) | Good taste, simplicity, data first, deep modules, refactoring |
| [Git and commits](Git-and-Commits.md) | One logical change, messages that explain why, bisectable history |
| [Continuous integration and delivery](CI-CD.md) | Mainline, self-testing builds, the deployment pipeline, DORA metrics, release strategies |
| [Twelve-Factor](Twelve-Factor.md) | Each factor, what violating it looks like, and how to check |
| [Distributed systems](Distributed-Systems.md) | Fallacies, timeouts, retries with jitter, idempotency, locks, clocks |
| [Databases and migrations](Databases-and-Migrations.md) | Expand and contract, advisory locks, RLS, time zones |
| [Testing](Testing.md) | The pyramid, TDD, real dependencies in tests, flaky tests |
| [Reliability and operations](Reliability-and-Operations.md) | SLOs, error budgets, golden signals, postmortems, observability |
| [Security](Security.md) | Least privilege, secrets, input at the edge, SSRF |
| [APIs and compatibility](APIs-and-Compatibility.md) | Don't break userspace, Hyrum's law, versioning |
| [Code review](Code-Review.md) | What to review, small changes, reviewing AI output |
| [AI engineering](AI-Engineering.md) | Working with coding agents (ECC) and building on models |
| [Laws and quotes](Laws-and-Quotes.md) | The named laws and well-known lines, with attribution |
| [Lessons from this repository](Lessons-From-This-Repo.md) | Real mistakes made here, and the rule each one became |
| [Sources](Sources.md) | Every source cited, with a column for checking it |

## Status of the sources

This wiki was written without web access. It draws on well-known books, talks and essays.
- **Quotes** are given word for word only where the wording is well established.
- **Paraphrases** are marked *(paraphrase)*.
- **Every source** is listed in [Sources](Sources.md) with a **Verified** column. Tick it
  when you have checked the link and the wording, and correct the page if it differs.

## Keeping it useful

- **One page per topic, rules first.** If a page grows past what someone reads in ten
  minutes, split it.
- **Add a lesson when something goes wrong.** Write it into [Lessons](Lessons-From-This-Repo.md),
  and into a `ci-baseline check` rule if a machine can catch it.
- **Prefer an example to an adjective.** "Every network call has a timeout" beats "be robust".
