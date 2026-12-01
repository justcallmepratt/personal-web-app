# Continuous integration and delivery

## Rules

1. **One mainline. Integrate at least daily.** Branches live for hours or days, not weeks.
2. **The build tests itself:** one command (`make verify`), the same on a laptop and in CI.
3. **Keep the commit stage fast,** under about ten minutes. Slow suites run in a later stage.
4. **Fix a broken mainline first.** Revert, then fix. Nobody merges on red.
5. **Test against the current mainline:** require up-to-date branches, or use a merge queue.
6. **Build once, deploy the same artifact everywhere,** by digest.
7. **Deploying is routine:** automated, small, frequent, reversible.
8. **Separate deploy from release:** merge unfinished work behind a feature toggle.

## Continuous integration: Martin Fowler

Fowler's article (first 2000, revised 2006 and 2024) lists the practices. Close to his
headings *(paraphrase; verify the exact list)*:
- Put everything in a version-controlled mainline.
- Automate the build.
- Make the build self-testing.
- Everyone pushes commits to the mainline every day.
- Every push to mainline should trigger a build.
- Fix broken builds immediately.
- Keep the build fast.
- Hide work in progress.
- Test in a clone of the production environment.
- Everyone can see what's happening.
- Automate deployment.

> "If it hurts, do it more often." Martin Fowler, *FrequencyReducesDifficulty*.

Integration and deployment hurt when they are rare, because changes pile up. Do them all
the time and each one is small.

## The deployment pipeline: Humble and Farley

*Continuous Delivery* (Jez Humble and David Farley, 2010) describes the pipeline the
baseline's `ci.yml` implements:

```
commit stage ──▶ artifact ──▶ acceptance ──▶ staging ──▶ production
 (fast tests)    (built once)  (slower tests)  (same artifact) (same artifact)
```

- **The artifact is built once.** Each stage adds confidence in the same binary or image.
  Rebuilding per environment means production runs something nobody tested.
- **Each stage can stop promotion.** A smoke test failure in staging means production never
  sees that digest.
- **Config differs per environment, the artifact does not** ([Twelve-Factor](Twelve-Factor.md) III and V).

## Measuring delivery: DORA

The DORA research (Nicole Forsgren, Jez Humble and Gene Kim, *Accelerate*, 2018) found
four measures that separate high and low performers:

| Measure | What | Good looks like |
|---|---|---|
| **Deployment frequency** | How often production changes | On demand, several times a day |
| **Lead time for changes** | Commit to running in production | Under a day |
| **Change failure rate** | Deploys that need a fix or rollback | Low, around 0–15% |
| **Time to restore service** | Recovery from a failure in production | Under an hour |

Later DORA reports renamed and extended these, for example to "failed deployment recovery
time" *(verify the current names)*. The research found speed and stability improve together.

## Trunk-based development

Small batches straight to mainline, or short-lived branches merged within a day or two.
Long-lived feature branches go against integration, because the merge at the end is the
integration, done late. Unfinished work hides behind toggles.

## Feature toggles: Pete Hodgson, on martinfowler.com

Four kinds, each with its own lifetime:

| Kind | Example | Lives for |
|---|---|---|
| Release | New checkout flow, merged switched off | Days to weeks, then removed |
| Experiment | A/B test of a headline | The experiment |
| Ops | Kill switch for an expensive feature | Long; it's a control |
| Permission | Beta features for some users | Long |

A release toggle that stays for months is debt. Put a removal date on it. In this
repository, `MARKET_RESEARCH_ENABLED=false` is an ops toggle: the job ships switched off.

## Release strategies

| Strategy | How | Use when |
|---|---|---|
| **Rolling** | Replace instances a few at a time | The default on most platforms |
| **Blue-green** (Fowler's bliki) | Two identical environments; switch traffic at once; switch back to roll back | Instant rollback needed; enough capacity for two |
| **Canary** | Send a small share of traffic to the new version, watch, then widen | Many users; good metrics |
| **Dark launch** | Deploy code paths switched off, or shadow traffic | Risky backend changes |

Each strategy needs [backward-compatible migrations](Databases-and-Migrations.md), because
old and new versions run at the same time.

## Rollback

- **Roll back by redeploying the previous digest.** Keep the last few digests in the run
  summary or a release log.
- **Practise it.** A rollback path that has never run won't work when it's needed.
- **Fix forward only when rolling back is worse,** for example after a migration the old
  code can't read. Expand and contract exists to prevent exactly that.

## In the baseline

`templates/.github/workflows/ci.yml` gives:
- **PR:** title → baseline check → verify → build.
- **`main`:** push by digest → staging (migrate, deploy, smoke) → production.
- Deploys queue and are never cancelled halfway.
- `production` can require a reviewer.
