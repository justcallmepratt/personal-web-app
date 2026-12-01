# Testing

## Rules

1. **Every fix comes with a test that fails without it.** Every feature comes with tests of
   its behaviour.
2. **Many fast unit tests, fewer integration tests, very few end-to-end tests.**
3. **Test against real dependencies where it matters.** Use Testcontainers for the database,
   not an in-memory stand-in with different SQL.
4. **A skipped test is not a passing test.** CI fails if a required suite didn't run.
5. **Flaky tests get fixed or deleted within days.** A suite people distrust is worse than none.
6. **Test behaviour, not implementation.** Tests that break on every refactor get ignored.

> "Program testing can be used to show the presence of bugs, but never to show their
> absence!" Edsger W. Dijkstra, 1970.

## The test pyramid

Mike Cohn introduced it in *Succeeding with Agile* (2009). Fowler's *TestPyramid* bliki
and Ham Vocke's *The Practical Test Pyramid* (on martinfowler.com) developed it:

```
        /\        end-to-end: a few journeys through the real UI
       /  \
      /----\      integration: service + real DB, contract tests between services
     /      \
    /--------\    unit: pure logic, milliseconds each, thousands of them
```

The anti-pattern is the "ice-cream cone": mostly manual and UI tests, few unit tests. It
is slow and brittle.

## Test-driven development: Kent Beck

*Test-Driven Development: By Example* (2002):
1. **Red:** write a small test that fails.
2. **Green:** make it pass, as simply as possible.
3. **Refactor:** with tests green.

Even if you don't always work test-first, do it for bugs: reproduce the bug as a failing
test, then fix it. The test proves the fix and guards against regression.

## Real dependencies

This repository runs its Postgres tests with Testcontainers. CI then checks the reports
and fails if those tests were skipped, because Testcontainers skips quietly when Docker
is missing:

```bash
grep -q ' skipped="0"' target/surefire-reports/TEST-...PostgresPersistenceTest.xml \
  || { echo "::error::Postgres tests were skipped"; exit 1; }
```

The same idea applies anywhere: assert that the important suite ran, not only that
nothing failed.

## Contract tests

When services deploy separately, a consumer-driven contract test (Pact, or a shared JSON
schema checked by both sides) catches a breaking API change in the producer's CI, before
it ships.

## Evals are tests for model behaviour

A prompt or model change gets an eval run, just as a code change gets tests. See
[AI engineering](AI-Engineering.md#evals).

## Coverage

Coverage shows what is **not** tested. A gate (this repository uses JaCoCo in `mvn verify`)
stops it from silently dropping. Don't chase 100%: chase the risky code.

## Flaky tests

Common causes:
- real time and sleeps
- shared state between tests
- test order
- network calls
- unseeded randomness

Fixes:
- inject the clock
- isolate the data per test
- wait on conditions, not sleeps
- seed the random generator
