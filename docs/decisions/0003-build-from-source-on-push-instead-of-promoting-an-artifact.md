# 0003. Build from source on push, not build once and promote

- **Status:** Accepted, 2026-11-20 (PR #33 moved deploys to the platforms' Git integrations). The trade-off was first written down on 2026-12-01 (PR #131, practices review P9; PR #132, CI_CD.md).
- **Deciders:** the owner

## Context

Before PR #33, CI ran Railway and Vercel CLI deploy jobs that were failing or silently
skipping. The practices review (2026-12-01) later measured the repository against the
baseline kit's pipeline: build once, then promote the same artifact by digest
([CI_CD.md](../CI_CD.md), "Martin Fowler").

## Decision

`ci.yml` only verifies. Deployment is Vercel's Git integration and Railway's GitHub
integration: each platform builds from source on every push to `main`, and every PR gets
a Vercel preview. CI does not deploy and no deploy hook is involved. The repository does
not use the kit's build-once, promote-by-digest pipeline.

## Consequences

Good:

- CI has no deploy jobs to keep working: "no CI job or deploy hook is involved"
  (DEPLOYMENT.md, Railway: the API).
- Each platform builds with its own pinned build, which the practices review rates as
  low risk (P9).

Bad:

- The JAR that CI tested is not the artifact Railway ships. Railway builds its own image
  from the Dockerfile, and `release.yml` builds a third copy (P9).
- The frontend and the API deploy the same push independently, so for a few minutes they
  can run different versions. API changes must stay backward compatible for one deploy
  (P14, CI_CD.md "Compatibility between services").
- Schema changes cannot ride the deploy, so they are applied by hand
  ([0004](0004-apply-schema-changes-by-hand-with-flyway-off.md)).

## Alternatives considered

- **Build once and promote the image by digest** (the kit's pipeline). P9 names two ways
  to get there: deploy the image `release.yml` pushes, or turn on Railway's option to wait
  for CI. Neither is done, and P9 is a Note, with the owner setting optional.
- **CLI deploy jobs in CI.** This was the state before PR #33 and was removed because the
  jobs were failing or silently skipping.

## Links

- [PR #33](https://github.com/justcallmepratt/personal-web-app/pull/33), [PR #131](https://github.com/justcallmepratt/personal-web-app/pull/131), [PR #132](https://github.com/justcallmepratt/personal-web-app/pull/132)
- [CI_CD.md, The pipeline here](../CI_CD.md#the-pipeline-here)
- [PRACTICES_REVIEW_2026-12.md](../PRACTICES_REVIEW_2026-12.md): P9 and P14
- [DEPLOYMENT.md, Vercel](../DEPLOYMENT.md#vercel) and [Railway: the API](../DEPLOYMENT.md#railway-the-api)
- `backend/railway.toml`, replaced on 2026-12-05 by [`.railway/railway.ts`](../../.railway/railway.ts)
